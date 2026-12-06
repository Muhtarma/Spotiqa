import paho.mqtt.client as mqtt
import ssl
import time

class MQTTClient:
    def __init__(self, broker, port, subscribe_topic, publish_topic, handler, username, password):
        self.broker = broker
        self.port = port
        self.subscribe_topic = subscribe_topic
        self.publish_topic = publish_topic
        self.handler = handler

        self.client = mqtt.Client()

        self.client.username_pw_set(username, password)

        self.client.tls_set(cert_reqs=ssl.CERT_REQUIRED)
        self.client.tls_insecure_set(False)

        # Koppla callbacks
        self.client.on_connect = self._on_connect
        self.client.on_disconnect = self._on_disconnect
        self.client.on_message = self._on_message

    #Callbacks

    def _on_connect(self, client, userdata, flags, rc):
        print("result code: ", rc)
        
        if rc == 0:
            client.subscribe(self.subscribe_topic)
            print("Connected to broker")
        else:
            print("Connection failed")

    def _on_disconnect(self, client, userdata, rc):
        print("Disconnected, trying to reconnect...")
        while True:
            try:
                client.reconnect()
                print("Reconnected!")
                break
            except:
                print("Reconnect failed, retrying in 5s...")
                time.sleep(5)

    def _on_message(self, client, userdata, msg):
        message = msg.payload.decode()
        topic = msg.topic

        self.handler.interpret_command(topic, message)

        print("Message from topic:", topic)
        print("Payload:", message)

    #Metoder

    def start(self):
        self.client.connect(self.broker, self.port)
        self.client.loop_start()
        time.sleep(2)

    def publish(self, topic, value):
        self.client.publish(topic, value)