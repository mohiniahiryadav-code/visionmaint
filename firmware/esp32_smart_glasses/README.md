# GlassOps AI — ESP32 Smart Glasses Firmware Guide

## Hardware Requirements
- **Camera + Wi-Fi MCU**: AI-Thinker ESP32-CAM or ESP32-S3-EYE / XIAO ESP32S3 Sense
- **Micro-Display (HUD Prism)**: 0.96" SSD1306 I2C OLED (`0x3C`) or ST7789 SPI TFT reflected onto an optical combiner prism
- **Power**: 3.7V Li-Ion / LiPo cell with TP4056 / USB-C PD regulator

## Pin Mapping (AI-Thinker ESP32-CAM + SSD1306 OLED)
| Signal | ESP32-CAM GPIO | Notes |
| --- | --- | --- |
| OLED SDA | GPIO 14 | I2C Data |
| OLED SCL | GPIO 15 | I2C Clock |
| OLED VCC / GND | 3.3V / GND | Powered from 3.3V rail |

## Setup Steps
1. Open `esp32_smart_glasses.ino` in Arduino IDE (ESP32 board package v2.x/3.x).
2. Install `WebSockets` (Links2004), `ArduinoJson`, `Adafruit SSD1306`, and `Adafruit GFX`.
3. Update `WIFI_SSID`, `WIFI_PASSWORD`, and `GLASSOPS_HOST` (your PC's LAN IP running GlassOps AI on port `3000`).
4. Flash the sketch and note the printed IP address (e.g., `192.168.1.50`).
5. In GlassOps AI **Command Center**, switch to **Live ESP32 IP** and enter `http://192.168.1.50:81/stream`.
6. Any repair instruction pushed from the web console immediately broadcasts over `ws://<GLASSOPS_HOST>:3000/hud` to the glasses OLED display!
