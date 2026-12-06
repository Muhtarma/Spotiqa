"""All config for network & mqtt functionality stored here"""

""

#Device information
SENSOR_ID = 1
UNI = "KTH"
BUILDING = "BuildingA"
ROOM = "Room1"

#mqtt config

BROKER = "d6e115dc6d9041bf8030f388b1ad0c82.s1.eu.hivemq.cloud"
PORT = 8883
USERNAME = "Spotiqa"
PASSWORD = "SpotiqaPi4"


BASE_TOPIC = f"{UNI}/{BUILDING}/{ROOM}/{SENSOR_ID}"
PUBLISH_TOPIC = f"{BASE_TOPIC}/sensordata"
SUBSCRIBE_TOPIC = f"{BASE_TOPIC}/commands"

#wifi config