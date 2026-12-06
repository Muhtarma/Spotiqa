/**
 * Notification service.
 *
 * - Mirrors active subscriptions from Firestore into an in-memory index keyed
 *   by `${buildingValue}::${floorName}`.
 * - When MQTT delivers `availableSeats` for a known floor, evaluates each
 *   subscription on that floor and triggers a one-shot email if the threshold
 *   is met.
 * - Email delivery is delegated to the Firebase "Trigger Email" extension by
 *   writing a document to the `mail/` collection.
 * - After firing, the subscription is auto-disabled (`enabled: false`) so the
 *   user only gets one email until they re-enable it.
 */

import { initFirebase, getDb, admin, MAIL_COLLECTION } from "./firebase.js";

const STALE_DATA_MAX_AGE_MS = 5 * 60 * 1000;

// Map<floorKey, Array<sub>> where sub = { userId, key, threshold, email, ... }
const subscriptionsByFloor = new Map();

function rebuildUserSubs(userId, rawSubs) {
    // Drop any existing entries belonging to this user
    for (const [key, list] of subscriptionsByFloor) {
        const filtered = list.filter(s => s.userId !== userId);
        if (filtered.length === 0) {
            subscriptionsByFloor.delete(key);
        } else {
            subscriptionsByFloor.set(key, filtered);
        }
    }

    if (!rawSubs || typeof rawSubs !== "object") return;

    for (const [key, sub] of Object.entries(rawSubs)) {
        if (!sub || sub.enabled !== true) continue;
        if (!Number.isFinite(sub.threshold) || sub.threshold < 1) continue;
        if (typeof sub.email !== "string" || !sub.email.includes("@")) {
            console.warn(`Skipping subscription for user ${userId}/${key}: missing or invalid email`);
            continue;
        }

        const list = subscriptionsByFloor.get(key) || [];
        list.push({ userId, key, ...sub });
        subscriptionsByFloor.set(key, list);
    }
}

function buildEmailDoc(sub, availableSeats) {
    const FieldValue = admin.firestore.FieldValue;

    const locationLabel = sub.areaDescription
        ? `${sub.buildingLabel} - ${sub.floorName} (${sub.areaDescription})`
        : `${sub.buildingLabel} - ${sub.floorName}`;

    return {
        to: sub.email,
        message: {
            subject: `A seat is available at ${locationLabel}`,
            text: `Hi!\n\nThere ${availableSeats === 1 ? "is" : "are"} now ${availableSeats} seat${availableSeats === 1 ? "" : "s"} free at ${locationLabel} on KTH campus.\n\nOpen SpotiQA to grab one before they're taken.\n\nThis alert has been turned off automatically - re-enable it in SpotiQA if you want another notification later.`,
            html: `<p>Hi!</p>
<p>There ${availableSeats === 1 ? "is" : "are"} now <strong>${availableSeats} seat${availableSeats === 1 ? "" : "s"}</strong> free at <strong>${locationLabel}</strong> on KTH campus.</p>
<p>Open SpotiQA to grab one before they're taken.</p>
<p style="color:#666;font-size:12px">This alert has been turned off automatically - re-enable it in SpotiQA if you want another notification later.</p>`
        },
        createdAt: FieldValue.serverTimestamp()
    };
}

async function fireNotification(sub, availableSeats) {
    const db = getDb();
    const FieldValue = admin.firestore.FieldValue;

    // Optimistically remove from index so a burst of MQTT messages doesn't
    // queue several emails before Firestore tells us the sub is disabled.
    const list = subscriptionsByFloor.get(sub.key) || [];
    const remaining = list.filter(s => s.userId !== sub.userId);
    if (remaining.length === 0) {
        subscriptionsByFloor.delete(sub.key);
    } else {
        subscriptionsByFloor.set(sub.key, remaining);
    }

    await db.collection(MAIL_COLLECTION).add(buildEmailDoc(sub, availableSeats));

    const userRef = db.collection("spotiqa").doc(sub.userId);
    await userRef.update({
        [`notificationSubscriptions.${sub.key}.enabled`]: false,
        [`notificationSubscriptions.${sub.key}.lastNotifiedAt`]: FieldValue.serverTimestamp()
    });

    console.log(`Notification email queued for ${sub.email} (floor ${sub.key}, seats=${availableSeats})`);
}

export async function evaluateAndNotify(buildingValue, floorName, availableSeats, lastUpdated) {
    if (!Number.isFinite(availableSeats) || availableSeats < 0) return;

    if (typeof lastUpdated === "string") {
        const ts = Date.parse(lastUpdated);
        if (!Number.isNaN(ts) && Date.now() - ts > STALE_DATA_MAX_AGE_MS) {
            return;
        }
    }

    const key = `${buildingValue}::${floorName}`;
    const list = subscriptionsByFloor.get(key);
    if (!list || list.length === 0) return;

    // Snapshot the list - fireNotification mutates it
    const candidates = list.filter(sub => availableSeats >= sub.threshold);

    for (const sub of candidates) {
        try {
            await fireNotification(sub, availableSeats);
        } catch (err) {
            console.error(`Failed to send notification to ${sub.email} for ${key}:`, err);
        }
    }
}

export function startSubscriptionListener() {
    initFirebase();
    const db = getDb();

    db.collection("spotiqa").onSnapshot(
        snapshot => {
            snapshot.docChanges().forEach(change => {
                const userId = change.doc.id;
                if (change.type === "removed") {
                    rebuildUserSubs(userId, {});
                } else {
                    rebuildUserSubs(userId, change.doc.data().notificationSubscriptions);
                }
            });
            console.log(`Notification index updated: tracking ${subscriptionsByFloor.size} floor(s).`);
        },
        error => {
            console.error("Firestore subscription listener error:", error);
        }
    );

    console.log("Notification service: Firestore subscription listener started.");
}

export function getStats() {
    const stats = {};
    for (const [key, list] of subscriptionsByFloor) {
        stats[key] = list.length;
    }
    return {
        floorsTracked: subscriptionsByFloor.size,
        subscribersPerFloor: stats,
        mailCollection: MAIL_COLLECTION
    };
}

/**
 * Writes a hard-coded test email to the `mail/` collection so you can verify
 * that the Trigger Email extension is wired up correctly. Returns the doc id.
 */
export async function sendTestEmail(toAddress) {
    if (typeof toAddress !== "string" || !toAddress.includes("@")) {
        throw new Error("Invalid recipient address");
    }
    const db = getDb();
    const ref = await db.collection(MAIL_COLLECTION).add({
        to: toAddress,
        message: {
            subject: "SpotiQA test email",
            text: "If you received this, the Firebase Trigger Email extension is working correctly.",
            html: "<p>If you received this, the Firebase Trigger Email extension is working correctly.</p>"
        },
        createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
    return ref.id;
}
