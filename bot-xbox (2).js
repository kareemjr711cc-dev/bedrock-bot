const fs = require("fs");
const bedrock = require("bedrock-protocol");
const { Titles } = require("prismarine-auth");

const config = JSON.parse(fs.readFileSync("./config.json", "utf8"));

if (config.offline) {
  console.error("❌ This bot is configured for offline mode.");
  console.error("❌ For Aternos official servers, set 'offline: false' in config.json");
  process.exit(1);
}

// Railway variables (optional): AUTH_MODE, MC_ACCOUNT, AUTH_DIR
const AUTH = {
  switch:  { authTitle: Titles.MinecraftNintendoSwitch, flow: "live", deviceType: "Nintendo" },
  android: { authTitle: Titles.MinecraftAndroid, flow: "sisu", deviceType: "Android" },
  ios:     { authTitle: Titles.MinecraftIOS, flow: "sisu", deviceType: "iOS" },
};
const AUTH_MODE = AUTH[process.env.AUTH_MODE] ? process.env.AUTH_MODE : "switch";
const ACCOUNT = process.env.MC_ACCOUNT || config.account.username;
const AUTH_DIR = process.env.AUTH_DIR || "/data/auth";

const RETRY_DELAY_MS = 15000;
let client = null;
let stopping = false;

function connect() {
  if (stopping) return;

  console.log(`[BOT] Attempting to connect to ${config.server.host}:${config.server.port} ...`);
  console.log("[AUTH] If this is the first run, a Microsoft sign-in code will appear below.");

  console.log(`[AUTH] mode=${AUTH_MODE} account=${ACCOUNT} cache=${AUTH_DIR}`);

  try {
    client = bedrock.createClient({
      host: config.server.host,
      port: config.server.port,
      version: config.server.version,
      username: ACCOUNT,
      profilesFolder: AUTH_DIR,
      ...AUTH[AUTH_MODE],
      offline: false
      // bedrock-protocol handles the Xbox device-code login internally
      // and caches the tokens in AUTH_DIR
    });

    client.on("join", () => {
      console.log(`✅ [BOT] Joined ${config.server.host}:${config.server.port}`);
      console.log(`🎮 [BOT] Playing as: ${client.username}`);
    });

    client.on("spawn", () => {
      console.log("[BOT] ✨ Spawned successfully!");
      console.log("[BOT] Bot is now in the server (no movement will be sent)");
    });

    client.on("disconnect", (packet) => {
      console.log("[BOT] ⚠️  Disconnected:", packet?.reason || "Unknown reason");
    });

    client.on("close", () => {
      console.log("[BOT] Connection closed");
      scheduleReconnect();
    });

    client.on("error", (err) => {
      console.error("[BOT] ❌ Error:", err?.message || err);
    });
  } catch (error) {
    console.error("[BOT] Connection error:", error.message);
    scheduleReconnect();
  }
}

function scheduleReconnect() {
  if (stopping) return;
  console.log(`[BOT] Retrying in ${RETRY_DELAY_MS / 1000}s...`);
  setTimeout(connect, RETRY_DELAY_MS);
}

process.on("SIGINT", () => {
  console.log("\n[BOT] Stopping...");
  stopping = true;
  try { client?.disconnect("Bot stopped."); } catch {}
  process.exit(0);
});

// Start the bot
connect();
