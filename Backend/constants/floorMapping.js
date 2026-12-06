/**
 * Maps MQTT sensor topics (without trailing /sensordata) to a frontend
 * (buildingValue, floorName) pair. The frontend uses these values as keys
 * for notification subscriptions.
 *
 * Add new entries here as more sensors are deployed. Topic format:
 *   "<UNI>/<BUILDING>/<ROOM>/<SENSOR_ID>"
 */
export const sensorToFloor = {
    "KTH/BuildingA/Room1/1": { buildingValue: "building-q", floorName: "Floor 2" }
};

export function lookupFloor(uni, building, room, sensor_id) {
    const topic = `${uni}/${building}/${room}/${sensor_id}`;
    return sensorToFloor[topic] || null;
}
