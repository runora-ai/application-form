const crypto = require("crypto");
const fs = require("fs");
const http = require("http");
const path = require("path");
const { URL } = require("url");

const PORT = Number(process.env.PORT || 8787);
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, "public");
const DATA_DIR = path.join(ROOT, "data");
const SUBMISSIONS_FILE = path.join(DATA_DIR, "submissions.json");
const PAYMENT_INTEREST_FILE = path.join(DATA_DIR, "payment-interest.json");

const CONTENT_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp"
};

function ensureDataFile(filePath) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, "[]\n", "utf8");
  }
}

function readJsonArray(filePath) {
  ensureDataFile(filePath);
  const raw = fs.readFileSync(filePath, "utf8").trim();
  if (!raw) return [];
  const parsed = JSON.parse(raw);
  return Array.isArray(parsed) ? parsed : [];
}

function appendRecord(filePath, record) {
  const records = readJsonArray(filePath);
  records.push(record);
  fs.writeFileSync(filePath, `${JSON.stringify(records, null, 2)}\n`, "utf8");
  return record;
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  response.end(JSON.stringify(payload));
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        request.destroy();
        reject(new Error("Request body too large"));
      }
    });
    request.on("end", () => resolve(body));
    request.on("error", reject);
  });
}

function clean(value) {
  return String(value || "").trim();
}

function validateApplication(input) {
  const application = {
    companyName: clean(input.companyName),
    contact: clean(input.contact),
    email: clean(input.email).toLowerCase(),
    industry: clean(input.industry),
    automationRequirements: clean(input.automationRequirements)
  };

  const errors = {};
  if (!application.companyName) errors.companyName = "Company name is required.";
  if (!application.contact) errors.contact = "Contact is required.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(application.email)) {
    errors.email = "A valid email is required.";
  }
  if (!application.industry) errors.industry = "Industry or sector is required.";
  if (application.automationRequirements.length < 20) {
    errors.automationRequirements = "Share at least 20 characters about the automation requirement.";
  }

  return { application, errors };
}

function serveStatic(request, response, url) {
  const pathname = url.pathname === "/" ? "/index.html" : url.pathname;
  const safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(PUBLIC_DIR, safePath);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Not found");
      return;
    }

    const contentType = CONTENT_TYPES[path.extname(filePath)] || "application/octet-stream";
    response.writeHead(200, {
      "Content-Type": contentType,
      "Cache-Control": contentType.includes("html") ? "no-store" : "public, max-age=3600"
    });
    response.end(content);
  });
}

async function handleApi(request, response, url) {
  if (request.method === "GET" && url.pathname === "/api/health") {
    sendJson(response, 200, { ok: true });
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/applications") {
    sendJson(response, 200, { applications: readJsonArray(SUBMISSIONS_FILE) });
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/applications") {
    try {
      const payload = JSON.parse(await readBody(request) || "{}");
      const { application, errors } = validateApplication(payload);

      if (Object.keys(errors).length) {
        sendJson(response, 400, { ok: false, errors });
        return;
      }

      const saved = appendRecord(SUBMISSIONS_FILE, {
        id: crypto.randomUUID(),
        ...application,
        createdAt: new Date().toISOString()
      });
      sendJson(response, 201, { ok: true, application: saved });
    } catch (error) {
      sendJson(response, 400, { ok: false, error: "Invalid request." });
    }
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/payment-interest") {
    try {
      const payload = JSON.parse(await readBody(request) || "{}");
      const record = appendRecord(PAYMENT_INTEREST_FILE, {
        id: crypto.randomUUID(),
        companyName: clean(payload.companyName),
        email: clean(payload.email).toLowerCase(),
        selectedPlan: clean(payload.selectedPlan),
        createdAt: new Date().toISOString()
      });
      sendJson(response, 201, { ok: true, paymentInterest: record });
    } catch (error) {
      sendJson(response, 400, { ok: false, error: "Invalid request." });
    }
    return;
  }

  sendJson(response, 404, { ok: false, error: "API route not found." });
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);

  if (url.pathname.startsWith("/api/")) {
    await handleApi(request, response, url);
    return;
  }

  serveStatic(request, response, url);
});

ensureDataFile(SUBMISSIONS_FILE);
ensureDataFile(PAYMENT_INTEREST_FILE);

server.listen(PORT, () => {
  console.log(`Application form server running at http://127.0.0.1:${PORT}`);
});
