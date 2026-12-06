import json
import datetime
import time
from sensors.temperature import read_temperature
from sensors.sound import read_decibel
from sensors.seats import read_seats


class MessageHandler:
    def __init__(self, publish_topic, subscribe_topic, sensor_id, mqtt_client):
        self.publish_topic = publish_topic
        self.subscribe_topic = subscribe_topic
        self.sensor_id = sensor_id
        self.mqtt = mqtt_client

    def start_message(self):
        message = f"IoT device ID: {self.sensor_id} online"
        self.mqtt.publish(self.publish_topic, message)
        print("Published start message to", self.publish_topic)

    #Sends data from the sensors to the mqtt broker in json
    def send_sensor_data(self, temperature, decibel, seats):
        timestamp = time.time()

        payload = {
            "sensor_id": self.sensor_id,
            "temperature": temperature,
            "decibel": decibel,
            "availableSeats": seats,
            "time": timestamp
        }

        self.mqtt.publish(self.publish_topic, json.dumps(payload))


    # Reacts to commands sent to device performs action (only example as of now)
    def interpret_command(self, topic, message):
        if topic != self.subscribe_topic:
            return

        if message == "ping":
            self.ping()

    #Example action
    def ping(self):
        answer = {
            "device_id": self.sensor_id,
            "status": "RUNNING",
            "time": datetime.datetime.now().isoformat()
        }
        self.mqtt.publish(self.publish_topic, json.dumps(answer))