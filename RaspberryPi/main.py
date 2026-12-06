from mqtt.mqtt_client import MQTTClient
from mqtt.message_handler import MessageHandler
from config.config import *
from sensors.temperature import read_temperature
from sensors.sound import read_decibel
from sensors.seats import read_seats
import time

#Create instances of and connect mqtt client and message handler
message_handler = MessageHandler(PUBLISH_TOPIC, SUBSCRIBE_TOPIC, SENSOR_ID,mqtt_client=None)
mqtt_client = MQTTClient(BROKER, PORT, SUBSCRIBE_TOPIC, PUBLISH_TOPIC, message_handler, USERNAME, PASSWORD)
message_handler.mqtt = mqtt_client

# Connect to wifi
# connect_to_wifi()

#start mqtt client & send test message
mqtt_client.start()
message_handler.start_message()


#Read and send sensor data every 7s
while True:
    temperature = read_temperature()
    decibel = read_decibel()
    seats = read_seats()

    message_handler.send_sensor_data(temperature, decibel, seats)
    time.sleep(7)
