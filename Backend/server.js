import express from "express";
import cors from "cors";
import { SERVER_PORT } from "./config.js";

import api from "./api.js"
import * as mqtt from "./mqtt_client.js"
import { startSubscriptionListener, getStats, sendTestEmail } from "./notification_service.js";
import { flushAverages } from "./state.js"; // NEW

const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/_health/notifications", (_req, res) => {
    res.json(getStats());
});

app.post("/api/_test/email", async (req, res) => {
    const to = req.body?.to;
    if (!to) return res.status(400).json({ error: "Body must include 'to' (email address)" });
    try {
        const docId = await sendTestEmail(to);
        res.json({ status: "queued", mailDocId: docId, note: "Check the Trigger Email extension logs in Firebase Console if no email arrives within ~1 min." });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.use("/api", api);

try {
    startSubscriptionListener();
} catch (err) {
    console.error("Could not start notification subscription listener:", err.message);
    console.error("Email notifications will NOT work until Firebase Admin credentials are configured.");
    console.error("See Backend/README for setup instructions.");
}

mqtt.initMQTT();

// Flush sensor averages to Firestore every 60 seconds — NEW
setInterval(() => {
    flushAverages().catch(err => console.error("flushAverages failed:", err));
    console.log("Flushed local storage; Average saved in firebase");
}, 60_000);

function start_server() {
    console.log("Server started on port: " + SERVER_PORT);
}

app.listen(SERVER_PORT, start_server);

