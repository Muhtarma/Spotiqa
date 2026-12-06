/**
 * Manages backend state.
 *
 * Sensor data is stored in a nested map keyed by topic segments:
 *   state[uni][building][room][sensor_id] = { ...latestPayload }
 *
 * Topic format expected: uni/building/room/sensor_id/sensordata
 */

import { getDb } from "./firebase.js";
import { FieldValue } from "firebase-admin/firestore";

const state = {};
const buffer = {}; // Accumulates readings between flushes

// Debounce timers for Firestore latest-reading writes, keyed by sensor path.
// Prevents writing to Firestore on every single MQTT message.
const latestWriteTimers = {};
const LATEST_WRITE_DEBOUNCE_MS = 5_000; // mirrors the frontend's old poll interval

/**
 * Writes the latest reading for one sensor to:
 *   sensorLatest/{uni}/buildings/{building}/rooms/{room}/sensors/{sensor_id}
 *
 * Uses setDoc with merge:false so the document always reflects the newest payload
 * and never accumulates stale fields.
 */
function flushLatestToFirestore(uni, building, room, sensor_id) {
    const reading = state[uni]?.[building]?.[room]?.[sensor_id];
    if (!reading) return;

    const db = getDb();
    const docRef = db
        .collection("sensorLatest").doc(uni)
        .collection(building).doc(room)
        .collection(sensor_id).doc("latest");

    docRef.set({
        ...reading,
        updatedAt: FieldValue.serverTimestamp(),
    }).catch(err =>
        console.error(`flushLatestToFirestore failed for ${uni}/${building}/${room}/${sensor_id}:`, err)
    );
}

/**
 * Stores a parsed JSON payload under the correct path in state,
 * pushes the reading into the averaging buffer, and schedules a
 * debounced write of the latest reading to Firestore.
 *
 * @param {string[]} parts - Topic segments, e.g. ["KTH", "BuildingA", "Room1", "1", "sensordata"]
 * @param {object} payload - Parsed JSON object from the sensor
 */
export function setState(parts, payload) {
    const [uni, building, room, sensor_id, type] = parts;

    // Only store sensordata messages
    if (type !== "sensordata") return;

    // Latest reading — behaviour unchanged, still served by getSensor/getRoom etc.
    if (!state[uni]) state[uni] = {};
    if (!state[uni][building]) state[uni][building] = {};
    if (!state[uni][building][room]) state[uni][building][room] = {};

    state[uni][building][room][sensor_id] = {
        ...payload,
        last_updated: new Date().toISOString()
    };

    // Buffer the numeric fields for averaging — no assumptions about payload shape
    if (!buffer[uni]) buffer[uni] = {};
    if (!buffer[uni][building]) buffer[uni][building] = {};
    if (!buffer[uni][building][room]) buffer[uni][building][room] = {};
    if (!buffer[uni][building][room][sensor_id]) buffer[uni][building][room][sensor_id] = [];

    buffer[uni][building][room][sensor_id].push(payload);

    // Debounced write: reset the timer on every incoming message so we only
    // write to Firestore once the stream goes quiet for LATEST_WRITE_DEBOUNCE_MS,
    // or at most once per interval when messages arrive continuously.
    const timerKey = `${uni}/${building}/${room}/${sensor_id}`;
    if (latestWriteTimers[timerKey]) {
        clearTimeout(latestWriteTimers[timerKey]);
    }
    latestWriteTimers[timerKey] = setTimeout(() => {
        flushLatestToFirestore(uni, building, room, sensor_id);
        delete latestWriteTimers[timerKey];
    }, LATEST_WRITE_DEBOUNCE_MS);
}

/**
 * Averages all buffered readings for every sensor, writes one Firestore document
 * per sensor, then trims each sensor's history to the 10 most recent entries.
 * Called on a 60-second interval from server.js.
 */
export async function flushAverages() {
    const db = getDb();
    const writes = [];

    for (const uni in buffer)
    for (const building in buffer[uni])
    for (const room in buffer[uni][building])
    for (const sensor_id in buffer[uni][building][room]) {
        const readings = buffer[uni][building][room][sensor_id];
        if (readings.length === 0) continue;

        // Average every numeric field present in the payload
        const averaged = {};
        const numericKeys = Object.keys(readings[0]).filter(k => typeof readings[0][k] === "number");

        for (const key of numericKeys) {
            const avg = readings.reduce((sum, r) => sum + (r[key] ?? 0), 0) / readings.length;
            averaged[key] = parseFloat(avg.toFixed(2));
        }

        const colRef = db
            .collection("sensorHistory")
            .doc(uni)
            .collection(building)
            .doc(room)
            .collection(sensor_id);

        // Capture loop variables for the async closure
        const snapshot = { uni, building, room, sensor_id, averaged, sampleCount: readings.length };

        writes.push((async ({ averaged, sampleCount, colRef }) => {
            await colRef.add({
                ...averaged,
                sampleCount,
                recordedAt: FieldValue.serverTimestamp(),
            });

            // Keep only the 10 most recent entries
            const all = await colRef.orderBy("recordedAt", "desc").get();
            const toDelete = all.docs.slice(10);
            await Promise.all(toDelete.map(doc => doc.ref.delete()));
        })({ averaged: snapshot.averaged, sampleCount: snapshot.sampleCount, colRef }));

        // Clear buffer for this sensor immediately
        buffer[uni][building][room][sensor_id] = [];
    }

    await Promise.allSettled(writes);
}

/**
 * Returns the latest data for a specific sensor.
 * Returns null if path doesn't exist.
 */
export function getSensor(uni, building, room, sensor_id) {
    return state[uni]?.[building]?.[room]?.[sensor_id] ?? null;
}

/**
 * Returns all sensors under a given room.
 */
export function getRoom(uni, building, room) {
    return state[uni]?.[building]?.[room] ?? null;
}

/**
 * Returns all rooms and sensors under a building.
 */
export function getBuilding(uni, building) {
    return state[uni]?.[building] ?? null;
}

/**
 * Returns everything under a university.
 */
export function getUni(uni) {
    return state[uni] ?? null;
}