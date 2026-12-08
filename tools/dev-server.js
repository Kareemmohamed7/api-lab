// سيرفر محلي بسيط للاختبار: ملفات ستاتيك + /api/chat
const http = require("http");
const fs = require("fs");
const path = require("path");
const chat = require("../api/chat.js");
const root = path.join(__dirname, "..");
const types = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".json": "application/json" };

http.createServer((req, res) => {
  if (req.url.startsWith("/api/chat")) {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      const shim = {
        statusCode: 200, headers: {},
        setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
        status(c) { this.statusCode = c; return this; },
        json(o) { res.writeHead(this.statusCode, Object.assign({ "Content-Type": "application/json; charset=utf-8" }, this.headers)); res.end(JSON.stringify(o)); }
      };
      let body = {};
      try { body = JSON.parse(raw || "{}"); } catch (e) {}
      chat({ method: req.method, headers: req.headers, body: body }, shim);
    });
    return;
  }
  let p = decodeURIComponent(req.url.split("?")[0]);
  if (p === "/") p = "/index.html";
  const file = path.join(root, p);
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); return res.end("404"); }
  res.writeHead(200, { "Content-Type": types[path.extname(file)] || "text/plain; charset=utf-8" });
  res.end(fs.readFileSync(file));
}).listen(4173, () => console.log("http://localhost:4173"));
