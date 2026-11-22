import http from "node:http";

const port = Number(process.env.PORT) || 5000;

const req = http.get(
  { host: "127.0.0.1", port, path: "/health", timeout: 3000 },
  (res) => process.exit(res.statusCode === 200 ? 0 : 1)
);
req.on("error", () => process.exit(1));
req.on("timeout", () => {
  req.destroy();
  process.exit(1);
});
