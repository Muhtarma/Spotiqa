import mqtt from "mqtt";
import { BROKER, SUBSCRIBE_TOPIC, USERNAME, PASSWORD} from "./config.js";
import { setState, getSensor } from "./state.js";
import { lookupFloor } from "./constants/floorMapping.js";
import { evaluateAndNotify } from "./notification_service.js";

const client = mqtt.connect(BROKER, {
    username: USERNAME,
    password: PASSWORD
});

/**
 * Runs when connection to MQTT broker is established.
 * Subscribes to the wildcard topic (e.g. KTH/#) to catch all sensors.
 */
function on_connectCB() {
    console.log("Connected to MQTT broker");
    client.subscribe(SUBSCRIBE_TOPIC);
    console.log(`Subscribed to: ${SUBSCRIBE_TOPIC}`);
}
 
/**
 * Runs when a message arrives on any subscribed topic.
 * Parses the topic path and JSON payload, then stores in state.
 *
 * Expected topic format: uni/building/room/sensor_id/sensordata
 * Expected payload: JSON string, e.g. {"temperature": 22.4, "humidity": 45.1}
 *
 * @param {string} topic
 * @param {Buffer} message
 */
function on_messageCB(topic, message) {
    console.log(`Message on topic: ${topic}`);
 
    let payload;
    try {
        payload = JSON.parse(message.toString());
    } catch (e) {
        console.warn(`Non-JSON payload on topic ${topic}:`, message.toString());
        return;
    }
 
    const parts = topic.split("/");
    if (parts.length < 5) {
        console.warn("Unexpected topic format:", topic);
        return;
    }

    setState(parts, payload);

    // Notification trigger: only fire on sensordata frames that carry seat info.
    const [uni, building, room, sensor_id, type] = parts;
    if (type !== "sensordata") return;
    if (!Number.isFinite(payload.availableSeats)) return;

    const floor = lookupFloor(uni, building, room, sensor_id);
    if (!floor) return;

    const stored = getSensor(uni, building, room, sensor_id);
    evaluateAndNotify(floor.buildingValue, floor.floorName, payload.availableSeats, stored?.last_updated)
        .catch(err => console.error("evaluateAndNotify failed:", err));
}
 
/**
 * Publishes a JSON message to a specific topic.
 * @param {string} topic - Full topic path, e.g. KTH/BuildingA/Room1/1/commands
 * @param {object|string} message
 */
export function publish_message(topic, message) {
    const payload = typeof message === "string" ? message : JSON.stringify(message);
    client.publish(topic, payload);
    console.log(`Published to ${topic}:`, payload);
}
 
export function initMQTT() {
    client.on("connect", on_connectCB);
    client.on("message", on_messageCB);
}
 