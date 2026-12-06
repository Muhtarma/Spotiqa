import express from "express";
import * as mqtt from "./mqtt_client.js"
import { getSensor, getRoom, getBuilding, getUni } from "./state.js";
import { publish_message } from "./mqtt_client.js";
import { getDb } from "./firebase.js";

const router = express.Router();

/**
 * GET /api/:uni
 * Returns all data under a university.
 */
router.get("/:uni", (req, res) => {
    const data = getUni(req.params.uni);
    if (!data) return res.status(404).json({ error: "University not found" });
    res.json(data);
});
 
/**
 * GET /api/:uni/:building
 * Returns all data under a building.
 */
router.get("/:uni/:building", (req, res) => {
    const { uni, building } = req.params;
    const data = getBuilding(uni, building);
    if (!data) return res.status(404).json({ error: "Building not found" });
    res.json(data);
});
 
/**
 * GET /api/:uni/:building/:room
 * Returns all sensors in a room.
 */
router.get("/:uni/:building/:room", (req, res) => {
    const { uni, building, room } = req.params;
    const data = getRoom(uni, building, room);
    if (!data) return res.status(404).json({ error: "Room not found" });
    res.json(data);
});
 
/**
 * GET /api/:uni/:building/:room/:sensor_id
 * Returns the latest data from a specific sensor.
 */
router.get("/:uni/:building/:room/:sensor_id", (req, res) => {
    const { uni, building, room, sensor_id } = req.params;
    const data = getSensor(uni, building, room, sensor_id);
    if (!data) return res.status(404).json({ error: "Sensor not found" });
    res.json(data);
});

router.get("/:uni/:building/:room/:sensor_id/history", async (req, res) => {
    const { uni, building, room, sensor_id } = req.params;
    try {
        const snapshot = await getDb()
            .collection("sensorHistory")
            .doc(uni)
            .collection(building)
            .doc(room)
            .collection(sensor_id)
            .orderBy("recordedAt", "desc")
            .limit(10)
            .get();

        if (snapshot.empty) return res.status(404).json({ error: "No history found" });

        const history = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
            recordedAt: doc.data().recordedAt?.toDate().toISOString() ?? null
        }));

        res.json(history);
    } catch (err) {
        console.error("Failed to fetch sensor history:", err);
        res.status(500).json({ error: "Failed to fetch history" });
    }
});
 
/**
 * POST /api/:uni/:building/:room/:sensor_id/command
 * Publishes a command to a specific sensor's command topic.
 * Body: { "command": "..." }
 */
router.post("/:uni/:building/:room/:sensor_id/command", (req, res) => {
    const { uni, building, room, sensor_id } = req.params;
    const topic = `${uni}/${building}/${room}/${sensor_id}/commands`;
    const payload = req.body;
 
    if (!payload || Object.keys(payload).length === 0) {
        return res.status(400).json({ error: "Empty body" });
    }
 
    publish_message(topic, payload);
    res.json({ status: "sent", topic, payload });
});
 
export default router;