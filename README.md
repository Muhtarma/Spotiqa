# Spotiqa: Campus Study Space Optimization

Spotiqa was developed as a collaborative group project for **Course II1302 (VT26)** by **Group 12**. The team was structured into two primary sub-teams operating under an Agile Scrum framework across four development sprints:

> **Live Demo:** [spotiqa.web.app](https://spotiqa.web.app/#/auth)

Spotiqa is a prototype Internet of Things (IoT) device and web platform designed to address occupancy and capacity inefficiencies at educational institutions like KTH. By combining real-time camera based people tracking, environmental sensing, and an interactive web dashboard, Spotiqa helps students quickly locate available study spaces while providing administrators with actionable occupancy insights.


## 🏗️ System Architecture

Spotiqa is built as a distributed, multi layered IoT solution divided into three core tiers:

1. **Physical Edge Layer:** Deployed on-site with a Raspberry Pi 4, a Raspberry Pi AI Camera (Sony IMX500 sensor) running a YOLOv8n-based object detection pipeline, a DHT11 temperature and humidity sensor, and a local LED status display.
2. **Data Transmission Layer:** Utilizes HiveMQ Cloud (MQTT broker) for real-time messaging between the physical edge device and the cloud backend, synchronized via Firebase Realtime Database.
3. **User Application Layer:** A responsive web application built with Vue.js featuring a **Student Interface Dashboard** for live occupancy querying and a secure **Administration Operations Panel** for staff management.


## 🚀 Key Features

* **Real-time Occupancy Monitoring:** Tracks room seat availability dynamically (e.g., displaying free/total seats) using computer vision.
* **Environmental Sensing:** Monitors local microclimate conditions (temperature and humidity).
* **Student Dashboard:** Filter buildings, view study areas, save favorites, and configure availability notifications.
* **Admin Operations Panel:** Add/remove study spaces, send out broadcast area notices, and analyze historical trend charts.
* **On-Site LED Display:** Provides immediate local feedback directly at the study area.

---

## 🛠️ Tech Stack

* **Hardware & Edge:** Raspberry Pi 4, Raspberry Pi AI Camera, DHT11 Sensor, LED Display
* **Protocols & Cloud:** MQTT (HiveMQ Cloud), Firebase Realtime Database
* **Frontend:** Vue.js
* **Computer Vision:** YOLOv8n-based pipeline

