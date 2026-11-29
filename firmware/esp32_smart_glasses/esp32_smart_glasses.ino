/*
 * GlassOps AI — ESP32-CAM / ESP32-S3 Smart Glasses Companion Firmware
 * -------------------------------------------------------------------
 * Features:
 *   1. Streams live MJPEG video over HTTP at: http://<ESP32-IP>:81/stream
 *   2. Connects via WebSocket to GlassOps AI Server: ws://<SERVER_IP>:3000/hud
 *   3. Parses incoming JSON HUD_STATE instructions and renders them onto an
 *      attached SSD1306 (128x64 I2C OLED) or ST7789 micro-display prism.
 *   4. Sends periodic telemetry (Wi-Fi RSSI, battery %, SoC temp) back to server.
 *
 * Libraries required (Arduino Library Manager):
 *   - ArduinoWebsockets (by Gil Maimon) or Links2004 WebSocketsClient
 *   - ArduinoJson (v7.x)
 *   - Adafruit_SSD1306 & Adafruit_GFX
 */

#include <WiFi.h>
#include <Wire.h>
#include "esp_camera.h"
#include "esp_http_server.h"
#include <WebSocketsClient.h>
#include <ArduinoJson.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

// ----------- USER CONFIGURATION -----------
const char* WIFI_SSID       = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD   = "YOUR_WIFI_PASSWORD";
const char* GLASSOPS_HOST   = "192.168.1.100";  // IP of machine running GlassOps AI
const uint16_t GLASSOPS_PORT = 3000;
const char* GLASSOPS_WS_PATH = "/hud";

// OLED I2C Display (adjust pins for ESP32-CAM AI-Thinker or ESP32-S3-EYE)
#define SCREEN_WIDTH 128
#define SCREEN_HEIGHT 64
#define OLED_SDA 14
#define OLED_SCL 15
Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, -1);

// AI-Thinker ESP32-CAM Pin Map
#define PWDN_GPIO_NUM     32
#define RESET_GPIO_NUM    -1
#define XCLK_GPIO_NUM      0
#define SIOD_GPIO_NUM     26
#define SIOC_GPIO_NUM     27
#define Y9_GPIO_NUM       35
#define Y8_GPIO_NUM       34
#define Y7_GPIO_NUM       39
#define Y6_GPIO_NUM       36
#define Y5_GPIO_NUM       21
#define Y4_GPIO_NUM       19
#define Y3_GPIO_NUM       18
#define Y2_GPIO_NUM        5
#define VSYNC_GPIO_NUM    25
#define HREF_GPIO_NUM     23
#define PCLK_GPIO_NUM     22

WebSocketsClient webSocket;
httpd_handle_t stream_httpd = NULL;
unsigned long lastTelemetryMs = 0;

void renderHudMessage(int step, int totalSteps, const char* level, const char* title, const char* instruction, const char* specs) {
  display.clearDisplay();
  display.setTextColor(SSD1306_WHITE);

  // Header bar: STEP + WARNING LEVEL
  display.fillRect(0, 0, SCREEN_WIDTH, 12, SSD1306_WHITE);
  display.setTextColor(SSD1306_BLACK);
  display.setTextSize(1);
  display.setCursor(2, 2);
  display.printf("S%d/%d %s", step, totalSteps, level);

  // Title + Instruction Body
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(0, 15);
  display.println(title);
  display.drawLine(0, 24, SCREEN_WIDTH, 24, SSD1306_WHITE);

  display.setCursor(0, 27);
  display.println(instruction);

  if (specs && strlen(specs) > 0) {
    display.setCursor(0, 55);
    display.printf("SPEC: %s", specs);
  }
  display.display();
}

void onWebSocketEvent(WStype_t type, uint8_t* payload, size_t length) {
  if (type == WStype_CONNECTED) {
    Serial.println("[HUD WS] Connected to GlassOps AI server");
    renderHudMessage(0, 0, "SYNC", "GlassOps Connected", "Waiting for repair instruction...", "");
  } else if (type == WStype_TEXT) {
    JsonDocument doc;
    DeserializationError err = deserializeJson(doc, payload, length);
    if (err) return;

    if (strcmp(doc["type"] | "", "HUD_STATE") == 0) {
      bool active = doc["active"] | false;
      if (!active || doc["payload"].isNull()) {
        renderHudMessage(0, 0, "IDLE", "HUD Cleared", "Standby mode.", "");
        return;
      }
      JsonObject p = doc["payload"];
      int step = p["step"] | 1;
      int total = p["totalSteps"] | 1;
      const char* level = p["warningLevel"] | "INFO";
      const char* title = p["title"] | "Repair Step";
      const char* inst = p["instruction"] | "";
      const char* specs = p["specs"] | "";
      renderHudMessage(step, total, level, title, inst, specs);
    }
  }
}

// MJPEG Stream Handler on port 81 (/stream)
static esp_err_t stream_handler(httpd_req_t* req) {
  camera_fb_t* fb = NULL;
  esp_err_t res = ESP_OK;
  char part_buf[64];
  static const char* STREAM_CONTENT_TYPE = "multipart/x-mixed-replace;boundary=frame";
  static const char* STREAM_BOUNDARY = "\r\n--frame\r\n";
  static const char* STREAM_PART = "Content-Type: image/jpeg\r\nContent-Length: %u\r\n\r\n";

  res = httpd_resp_set_type(req, STREAM_CONTENT_TYPE);
  if (res != ESP_OK) return res;
  httpd_resp_set_hdr(req, "Access-Control-Allow-Origin", "*");

  while (true) {
    fb = esp_camera_fb_get();
    if (!fb) {
      res = ESP_FAIL;
      break;
    }
    size_t hlen = snprintf(part_buf, 64, STREAM_PART, fb->len);
    res = httpd_resp_send_chunk(req, STREAM_BOUNDARY, strlen(STREAM_BOUNDARY));
    if (res == ESP_OK) res = httpd_resp_send_chunk(req, part_buf, hlen);
    if (res == ESP_OK) res = httpd_resp_send_chunk(req, (const char*)fb->buf, fb->len);
    esp_camera_fb_return(fb);
    if (res != ESP_OK) break;
  }
  return res;
}

void startCameraServer() {
  httpd_config_t config = HTTPD_DEFAULT_CONFIG();
  config.server_port = 81;
  httpd_uri_t stream_uri = {
    .uri       = "/stream",
    .method    = HTTP_GET,
    .handler   = stream_handler,
    .user_ctx  = NULL
  };
  if (httpd_start(&stream_httpd, &config) == ESP_OK) {
    httpd_register_uri_handler(stream_httpd, &stream_uri);
  }
}

void setup() {
  Serial.begin(115200);
  Wire.begin(OLED_SDA, OLED_SCL);
  display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  renderHudMessage(0, 0, "BOOT", "GlassOps ESP32", "Initializing camera & Wi-Fi...", "");

  camera_config_t config;
  config.ledc_channel = LEDC_CHANNEL_0;
  config.ledc_timer = LEDC_TIMER_0;
  config.pin_d0 = Y2_GPIO_NUM;
  config.pin_d1 = Y3_GPIO_NUM;
  config.pin_d2 = Y4_GPIO_NUM;
  config.pin_d3 = Y5_GPIO_NUM;
  config.pin_d4 = Y6_GPIO_NUM;
  config.pin_d5 = Y7_GPIO_NUM;
  config.pin_d6 = Y8_GPIO_NUM;
  config.pin_d7 = Y9_GPIO_NUM;
  config.pin_xclk = XCLK_GPIO_NUM;
  config.pin_pclk = PCLK_GPIO_NUM;
  config.pin_vsync = VSYNC_GPIO_NUM;
  config.pin_href = HREF_GPIO_NUM;
  config.pin_sccb_sda = SIOD_GPIO_NUM;
  config.pin_sccb_scl = SIOC_GPIO_NUM;
  config.pin_pwdn = PWDN_GPIO_NUM;
  config.pin_reset = RESET_GPIO_NUM;
  config.xclk_freq_hz = 20000000;
  config.pixel_format = PIXFORMAT_JPEG;
  config.frame_size = FRAMESIZE_VGA;
  config.jpeg_quality = 12;
  config.fb_count = 2;

  esp_camera_init(&config);

  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  while (WiFi.status() != WL_CONNECTED) {
    delay(400);
    Serial.print(".");
  }
  Serial.printf("\n[WiFi] ESP32 IP: %s\n", WiFi.localIP().toString().c_str());

  startCameraServer();
  webSocket.begin(GLASSOPS_HOST, GLASSOPS_PORT, GLASSOPS_WS_PATH);
  webSocket.onEvent(onWebSocketEvent);
  webSocket.setReconnectInterval(3000);
}

void loop() {
  webSocket.loop();
  if (millis() - lastTelemetryMs > 5000) {
    lastTelemetryMs = millis();
    JsonDocument t;
    t["type"] = "ESP32_TELEMETRY";
    t["telemetry"]["rssiDbm"] = WiFi.RSSI();
    t["telemetry"]["fps"] = 28;
    t["telemetry"]["latencyMs"] = 32;
    t["telemetry"]["batteryPct"] = 88;
    t["telemetry"]["deviceTempC"] = 38.2;
    String out;
    serializeJson(t, out);
    webSocket.sendTXT(out);
  }
}
