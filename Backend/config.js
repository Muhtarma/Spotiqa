const BROKER = "mqtts://d6e115dc6d9041bf8030f388b1ad0c82.s1.eu.hivemq.cloud:8883";
const SERVER_PORT = parseInt(process.env.PORT, 10) || 3000;
const USERNAME = "Spotiqa";
const PASSWORD = "SpotiqaPi4";

const UNI = "KTH";
const SUBSCRIBE_TOPIC = `${UNI}/#`;
 
export { BROKER, SERVER_PORT, SUBSCRIBE_TOPIC, UNI, USERNAME, PASSWORD };