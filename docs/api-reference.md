# Corteca Home Controller API Reference

**Version:** BBD Release 26.03 — External interfaces 3HH-16346-6003-DPZZA Issue 23 (November 2026)  
**Base URL pattern:** `https://l1api.{instance}.homewifi.nokia.com`  
**Swagger UI:** `https://edge.{instance}.homewifi.nokia.com/v3/swagger-ui/index.html`

> **Path format:** Every endpoint URL includes the microservice name as the first path segment.  
> Example: `GET /devicehub/devices/{device_id}/system/status`  
> Path parameters use **snake_case** (`device_id`, `home_wifi_id`, `member_id`) in actual requests.

---

## Table of Contents

1. [Authentication](#authentication)
2. [Rate Limiting](#rate-limiting)
3. [Key Identifiers](#key-identifiers)
4. [Microservices](#microservices)
5. [Subscriber Search](#subscriber-search)
6. [Network Device](#network-device)
7. [SSID](#ssid)
8. [Connected Devices (Members/Stations)](#connected-devices)
9. [Speed Test & Diagnostics](#speed-test--diagnostics)
10. [RSSI & Steering History](#rssi--steering-history)
11. [Topology & Mesh](#topology--mesh)
12. [Network History & Activity Log](#network-history--activity-log)
13. [Network Device Health](#network-device-health)
14. [WAN & Router Information](#wan--router-information)
15. [WLAN Configuration](#wlan-configuration)
16. [Reboot & Factory Reset](#reboot--factory-reset)
17. [Parental Controls](#parental-controls)
18. [Historical Statistics](#historical-statistics)
19. [Live Traffic](#live-traffic)
20. [Network Slicing](#network-slicing)
21. [WiFi Radios & Channels](#wifi-radios--channels)
22. [Support Operations](#support-operations)
23. [Device Provisioning](#device-provisioning)
24. [Device Association (Subscriber ↔ Device)](#device-association)
25. [Device Claim](#device-claim)
26. [Campaigns](#campaigns)
27. [Subscriber Account Management (Keycloak)](#subscriber-account-management)
28. [Kafka Data Ingestion](#kafka-data-ingestion)
29. [L1 Problem Finder](#l1-problem-finder)
30. [API Notifications (Webhooks)](#api-notifications)
31. [Data Privacy](#data-privacy)
32. [Advanced Device Management — Nokia CGI](#advanced-device-management--nokia-cgi)
33. [Advanced Device Management — USP/TR-069](#advanced-device-management--usptr-069)
34. [QoS / Airtime Management](#qos--airtime-management)
35. [HDM Integration](#hdm-integration)
36. [Analytics Dashboard](#analytics-dashboard)
37. [FCC Broadband Compliance](#fcc-broadband-compliance)
38. [Backup & Restore](#backup--restore)
39. [Firmware Upgrade](#firmware-upgrade) · [Push Configuration File](#push-configuration-file)
40. [Container Apps Management](#container-apps-management)
41. [L2 API (Metrics, Alarms, Steering)](#l2-api)
42. [Onboarding (Third-Party CPE)](#onboarding-third-party-cpe)
43. [JavaScript Extension Management](#javascript-extension-management)
44. [Event Analyzer](#event-analyzer)
45. [Fault Manager (Tenant Alarms)](#fault-manager-tenant-alarms)
46. [Application Management (Container Registry)](#application-management-container-registry)
47. [Proactive Engine](#proactive-engine)
48. [Data Model Access (rest-usp)](#data-model-access-rest-usp)
49. [Corteca AI MCP Server](#corteca-ai-mcp-server)
50. [Other Operations](#other-operations) (deployment reports, offline data model, fiber, FWA, F-Secure, Home Agent processes, presence, rebranding, shards, custom metrics, bulk delete)

---

## Authentication

**Microservice:** `auth`

Authentication uses Keycloak (OAuth2). You need a `clientId`/`clientSecret` (identifies your application) and a username/password (identifies the user).

### Get access token from credentials

```
POST /auth/token
```

**Headers:**

| Header | Value |
|--------|-------|
| `X-Service-Type` | `KC` |
| `clientId` | Your application client ID |
| `clientSecret` | Your application client secret |
| `Content-Type` | `application/json` |

**Request body:**

```json
{
  "email": "user@example.com",
  "grant_type": "password",
  "password": "yourpassword"
}
```

**Response:** Returns `access_token` and `refresh_token`.

> Do NOT request a new token until the current one expires. Use the refresh token first.

---

### Get access token from refresh token

```
POST /auth/token
```

**Headers:** Same as above.

**Request body:**

```json
{
  "grant_type": "refresh_token",
  "refresh_token": "your-refresh-token"
}
```

**Swagger:** `auth#/token/identifyUser`

---

### Backend access: client credentials (recommended by Nokia)

```
POST https://{auth-host}/sso/realms/{realm}/protocol/openid-connect/token
Content-Type: application/x-www-form-urlencoded

grant_type=client_credentials&client_id=api&client_secret={secret from Nokia}
```

Standard Keycloak token endpoint (demo2 realm: `nokiahwdemo2`). Reuse the token until it expires; don't call this from several threads at once. The password grant above is still supported but not recommended for backends; with it, use the refresh token instead of logging in again.

---

## Rate Limiting

- **200 API calls** per 5 minutes per user/tenant
- **Max 10 concurrent users**
- Calls must be **sequential** (one at a time, not parallel)
- For periodic/streaming data, use the Kafka interface instead

---

## Key Identifiers

| Identifier | What it is | Format |
|---|---|---|
| `home_wifi_id` / `network_id` | Home network ID = root device MAC | `AA-BB-CC-DD-EE-FF` (uppercase, hyphen-separated) |
| `device_id` | Any AP/router MAC (root or extender) | Same format |
| `member_id` | Connected client/station MAC | Same format |
| `customer_id` / `uuid` | Subscriber UUID | String |

---

## Microservices

| Microservice | Swagger `primaryName` | Purpose |
|---|---|---|
| auth | `auth` | Authentication tokens |
| device-hub | `device-hub` | Device-level control: SSID, radio, system, CGI |
| home-hub | `home-hub` | Home network level: members, mesh, WAN, slices |
| measures | `measures` | Speed tests, diagnostics, recommendations |
| subscribers | `subscribers` | Subscriber/inventory management |
| device-management | `device-management` | Device status, online stats |
| station-profiles | `station-profiles` | Device profiles, fingerprinting, friendly names |
| device-provisioning | `device-provisioning` | Provision/de-provision devices |
| stats | `stats` | WAN/device usage statistics |
| activity-log | `activity-log` | Network event history, logs |
| dashboard-bff | `dashboard-bff` | Subscriber search, RSSI, tenant config |
| onboarding | `onboarding` | Third-party CPE onboarding history |
| scheduler | `scheduler` | Campaign/FCC compliance schedules |
| upgrader | `upgrader` | Firmware lifecycle |
| container-management | `container-management` | Software module management |
| data-ingestion | `data-ingestion` | Kafka subscriptions |
| acs-proxy | `acs-proxy` | HDM server (TR-069) integration |
| ouife | `ouife` | L2 metrics, alarms, DFS, steering |
| shardhub | `shardhub` | Shard management |
| application-management | `application-management` | Container asset registry (apps, versions, assets) |
| extension-management | `extension-management` | JavaScript provisioning for USP devices |
| event-analyzer | `event-analyzer` | Device event statistics tracking |
| fmserver | `fmserver` | Tenant-level fault management / alarms |
| proactive-engine | `proactive-engine` | Condition-based automation rules (e.g. auto-reboot) |
| onboarding | `onboarding` | Third-party CPE onboarding transactions (Home Agent) |
| usp-mqtt-logger | `usp-mqtt-logger` | Fetch device logs, async op status |
| usp-operations | `usp-operations` | USP GET/SET/command operations run by campaigns |
| device-catalogue | `device-catalogue` | Device software features per hardware/software id |
| rest-usp | — (no Swagger) | Raw USP data model access: `/rest-usp/agents/{endpoint}/message` |
| ai/mcp | — | Corteca AI MCP server (`/ai/mcp`) |

---

## Subscriber Search

**Microservice:** `dashboard-bff`

### Search subscribers

```
GET /subscribers  (deprecated)
GET /subscribers  (current)
```

**Swagger:** `dashboard-bff#/subscribers/getSubscribers`

**Query parameters:**

| Parameter | Description |
|---|---|
| `email` | Wildcard search by email (requires mobile app account) |
| `name` | Wildcard search by name (requires mobile app account) |
| `device_id` | MAC address (uppercase, hyphen-separated). Minimum 4 octets recommended |
| `uuid` | Subscriber ID. First 4 chars minimum recommended |
| `serial_no` | Serial number (Nokia/USP devices) |
| `ops` | OUI + Product Class + Serial Number combination |
| `live_status` | `true` to include live online status (slower); default `false` |

**Key response fields:**

| Field | Value |
|---|---|
| `name` / `first_name` + `last_name` | Subscriber name |
| `email` | Subscriber email |
| `home_wifis[0].id` | Root device MAC address (= network ID) |
| `home_wifis[0].status.online` | Online status |
| `serial_number` | Device serial number |
| `customer_id` | Subscriber UUID |

---

### Get subscriber count

**Swagger:** `dashboard-bff#/subscribers/getSubscribersCount`

---

### Get MAC address from serial number

**Swagger:** `home-hub#/networks/networksGet`

Query with `serial_no`. Returns home topology including MAC address.

---

## Network Device

**Microservice:** `device-management`, `device-hub`, `device-catalogue`, `station-profiles`

### Get device status

```
GET /devices/{deviceId}/status
```

**Swagger:** `device-management#/Device Management/devicesDeviceIdStatusGet`

**Response fields:** `online`, `last_boot`, `model`, `firmware_version`, `hw_id`, `sw_id`, `unmanaged` flag.

---

### Get device live status (direct from device)

```
GET /devices/{deviceId}/system/status
```

**Swagger:** `device-hub#/System/devicesDeviceIdSystemStatusGet`

Returns: online/offline, software version, model (live, direct from device).

---

### Get device software features

```
GET /hardwares/{hardware_identifier}/softwares/{software_identifier}
```

**Swagger:** `device-catalogue#/Device Catalogue/getSoftwareFeatures`

Take `hw_id` and `sw_id` from the device status call.

Returns: speed test mode support, list of advanced features (`misc_feature`).

---

### Get router/bridge mode

```
GET /devices/{deviceId}/networks
```

**Swagger:** `device-hub#/Networks/devicesDeviceIdNetworksGet`

Bridge mode if response has `service_type` = `"INTERNET"` and `type` = `"bridge"`.  
*Nokia broadband devices only.*

---

### Get device serial number

```
GET /devices/{deviceId}/system/info
```

**Swagger:** `device-hub#/System/devicesDeviceIdSystemInfoGet`

*Note:* For Nokia/USP devices, get serial number from the mesh/topology API instead.

---

### Change device friendly name

```
PUT /networks/{homeWifiId}/member_profiles/{memberId}
GET /networks/{homeWifiId}/member_profiles
GET /networks/{homeWifiId}/member_profiles/{memberId}
```

**Swagger:** `station-profiles#/Station profile/networksHomeWifiIdMemberProfilesMemberIdPut`

---

### Get live memory and CPU usage

```
GET /devices/{deviceId}/system/info
```

**Swagger:** `device-hub#/System/devicesDeviceIdSystemInfoGet`

Returns persistent (ROM/Flash) and non-persistent memory in Kbytes; CPU usage in %.  
*USP and TR-069 devices only.*

---

### Get total online device count by model

```
GET /stats
```

**Swagger:** `device-management#/Stats/statsGet`

---

## SSID

**Microservice:** `device-hub`

### Get live SSID list

```
GET /devices/{deviceId}/wifi/vaps
```

**Swagger:** `device-hub#/Virtual Access Points/devicesDeviceIdWifiVapsGet`

If `enabled = true` and `hidden = false`, SSID is visible and can be used in heatmap filtering.

---

## Connected Devices

**Microservices:** `home-hub`, `station-profiles`, `device-hub`

### Get all devices in home network

```
GET /networks/{homeWifiId}/members
```

**Swagger:** `home-hub#/Members/networksHomeWifiIdMembersGet`

Returns online and offline stations with live RSSI, tx/rx rates.  
For MLO stations: check `links` field — each link is an affiliated station; show signal and live stats per link. The top-level signal is the best of the links.

Also returns `paused` (internet blocked), WiFi capabilities decoded from the (Re)association request (USP devices with the capability data model), and `last_disconnected_reason_code` (IEEE 802.11 reason code; for an online device, the last disconnect; USP devices that send it).

---

### Get device profile (fingerprinting)

```
GET /networks/{homeWifiId}/member_profiles
GET /networks/{homeWifiId}/member_profiles/{memberId}
```

**Swagger:** `station-profiles#/Station profile/networksHomeWifiIdMemberProfilesGet`

**Response fields:**

| Field | Description |
|---|---|
| `type` | Device type (TV, PHONE, LAPTOP, OTHER, etc.) |
| `mobility` | `MOBILE` or `STATIC` |
| `type_set_by` | `SYSTEM`, `USER`, `FING`, `FINGERBANK` |
| `type_confidence` | 0–100; 100 = user-set |
| `model_name` | Device model |
| `manufacturer` | Manufacturer name |
| `operating_system` | OS |

---

### Change device friendly name or type

```
PUT /networks/{homeWifiId}/member_profiles/{memberId}
```

**Swagger:** `station-profiles#/Station profile/networksHomeWifiIdMemberProfilesMemberIdPut`

---

### Pause or resume internet access

```
PATCH /networks/{homeWifiId}/members/{id}
```

**Swagger:** `home-hub#/Members/networksHomeWifiIdMembersIdPatch`

*Third-party CPEs only. For Nokia BB devices, use CGI parental control.*

---

### Get internet access status

```
GET /networks/{homeWifiId}/members
```

`paused: true` means internet is blocked.

**Swagger:** `home-hub#/Members/networksHomeWifiIdMembersGet`

---

### Get device types and quality scores

```
GET /types
```

**Swagger:** `station-profiles#/types/typesGet`

Returns connectivity/stability/coverage score thresholds per device type.

---

### Delete offline device

```
DELETE /networks/{homeWifiId}/stations/{id}
```

**Swagger:** `home-hub#/Stations/networksHomeWifiIdStationsIdDelete`

---

### Get devices connected to a specific network device

```
GET /devices/{deviceId}/wifi/stations
```

**Swagger:** `device-hub#/Stations/devicesDeviceIdWifiStationsGet`

*USP, TR-069, and select Nokia BB devices.*

---

### Get devices connected per SSID (assoc list)

```
GET /devices/{deviceId}/wifi/vaps/{id}/assoclist
```

**Swagger:** `device-hub#/Virtual Access Points/devicesDeviceIdWifiVapsIdAssoclistGet`

Returns: client MAC, RSSI, MCS, physical rate, tx/rx bytes. *Home Agent integrated devices.*

---

### Get failing-to-connect devices

```
GET /devices/{deviceId}/wifi/failed_stations
```

**Swagger:** `device-hub#/Stations/devicesDeviceIdWifiFailedStationsGet`

Returns: MAC address, failure reason, attempt timestamp. *USP devices only.*

---

## Speed Test & Diagnostics

**Microservice:** `measures`

### Initiate a diagnostic or speed test

```
POST /networks/{homeWifiId}/diagnostics
```

**Swagger:** `measures#/WiFi health - Diagnostics/networksHomeWifiIdDiagnosticsPost`

**Request body options:**

| Field | Description |
|---|---|
| `internet_quality` | Speed test (Ookla/Mlab/TR-143) |
| `latency_quality` | Ping test |
| `service_quality` | Service quality diagnostic |
| `wifi_channel_score` | Channel score diagnostic |
| `wifi_quality` | WiFi quality diagnostic |
| `speedtest_model` | Override speed test engine |

Returns a `diagnostic_id` to poll for results.

---

### Get diagnostic result / poll status

```
GET /networks/{homeWifiId}/diagnostics/{diagnosticId}
```

**Swagger:** `measures#/WiFi health - Diagnostics/networksHomeWifiIdDiagnosticsDiagnosticIdGet`

---

### Get diagnostics history

```
GET /networks/{homeWifiId}/diagnostics
```

**Swagger:** `measures#/WiFi health - Diagnostics/networksHomeWifiIdDiagnosticsGet`

Returns last 30 days, max 100 entries. Filter with `?filter=internet_quality` or `latency_quality`.

---

### Get/Set speed test configuration

```
GET /speedtest/configs
PUT /speedtest/configs
```

**Swagger:** `device-hub#/speedtest/speedtestConfigsGet` / `speedtestConfigsPut`

**Config fields:** `mode` (none/ookla/mlab/tr-143), `host`, download/upload URLs, `time_duration` (TR-143).  
Set `model: "RDOF"` for FCC compliance testing: several `server_config` objects allowed, `time_duration` 15 s (FCC: 10–15 s), `server_selection_time` ~50 s (picks the best server and covers slow test start).

---

### Get speed test mode on device

```
GET /devices/{deviceId}/speedtestparams
```

**Swagger:** `device-hub#/Speed Test mode/devicesDeviceIdSpeedtestparamsGet`

---

### Neighbor WiFi scan

```
GET /networks/{homeWifiId}/devices/{deviceId}/scan
```

**Swagger:** `measures#/Measures/networksHomeWifiIdDevicesDeviceIdScanGet`

Allow up to 5 min timeout. Returns nearby WiFi APs and their signal levels.

---

## RSSI & Steering History

**Microservice:** `dashboard-bff`

### Get RSSI and steering event history

```
GET /networks/{homeWifiId}/members/{memberId}/rssi
```

**Swagger:** `dashboard-bff#/RSSI/networksHomeWifiIdMembersMemberIdRssiGet`

**Query params:** `from`, `to` (timestamps).

**Response fields:** `operation` (ASSOCIATION / DISASSOCIATION / RSSI_THRESHOLD_CHANGE), `device_id` (which AP), `channel`, RSSI value.  
For MLO: `links` field contains per-link RSSI and band.

---

## Topology & Mesh

**Microservice:** `home-hub`, `device-hub`

### Get mesh topology

```
GET /networks/{homeWifiId}/mesh
```

**Swagger:** `home-hub#/Topology/networksHomeWifiIdMeshGet`

**Response structure:**
- `aps[]` — list of access points: online status, role (`controller`/`agent`), IP, SSIDs
- `meshbackhaulnodes[]` — nodes connected via backhaul
- `mlds` — MLO config (WiFi 7 devices)
- `links[]` — link info between endpoints; multiple objects per endpoint pair for MLO

---

### Onboard extender (add to trusted list)

```
POST /devices/{deviceId}/mesh/onboard
```

**Swagger:** `device-hub#/Extender/devicesDeviceIdMeshOnboardPost`

**Required params:** `serial_number` of extender, root device MAC. *Nokia USP/Home Agent only.*

---

### Get trusted extender list

```
GET /devices/{deviceId}/mesh/onboard
```

**Swagger:** `device-hub#/Extender/devicesDeviceIdMeshOnboardGet`

---

### Remove extender from trusted list

```
POST /devices/{deviceId}/mesh/offboard
```

**Swagger:** `device-hub#/Extender/devicesDeviceIdMeshOffboardPost`

---

### Remove offline extender from mesh

```
DELETE /devices/{deviceId}/wifi/extender/{extenderId}
```

**Swagger:** `device-hub#/Extender/devicesDeviceIdWifiExtenderIdDelete`

---

### Get modem/gateway association

```
GET /devices/{deviceId}/gateway        # device-management
```

**Swagger:** `device-management#/Topology/devicesDeviceIdGatewayGet` (the 26.03 guide still names `home-hub#/Topology/networksHomeWifiIdGatewayGet`, which isn't in the live Swagger)

Pass modem MAC → returns connected gateways. Pass gateway MAC → returns connected modem. *USP only.*

---

## Network History & Activity Log

**Microservice:** `activity-log`

### Search network activity

```
GET /networks/{homeWifiId}/activity_traces/
```

**Swagger:** `activity-log#/Networks/getNetworkActivity`

*Checked on demo2 (2026-11-12): the path is `activity_traces/` (`/activity` returns 500). Max 500 rows per page, `page` starts at 0. A client's events carry its MAC in `device_id`; `member_id` filtering returns nothing. Request payloads in operator events can contain passwords.*

**Query parameters:**

| Parameter | Description |
|---|---|
| `device_id` | Filter by AP or client MAC |
| `origin` | `USER`, `AGENT`, `DEVICE`, `MESHNETWORK` |
| `operation` | e.g. `DEV_REBOOT`, `DEV_FIRMWARE_UPGRADED` (comma-separated for multiple) |
| `from` / `to` | Date range |
| `page` / `size` | Pagination |

---

### Download activity history (CSV/text)

```
GET /networks/{homeWifiId}/activity_traces/download
```

**Swagger:** `activity-log#/Networks/downloadNetworkActivity`

Set `Accept: text/csv` or `Accept: text/plain` header.

---

### Log session event (care agent session tracking)

```
POST /networks/{homeWifiId}/activity_traces/
```

**Swagger:** `activity-log#/Networks/postNetworkActivity`

**Body:** `{"operation": "session_start"}` or `{"operation": "session_stop"}`

---

### Custom USP data model subscriptions

| Action | Swagger |
|---|---|
| Create subscription | `activity-log#/Monitors/createActivityLogMonitor` |
| Update subscription | `activity-log#/Monitors/updateActivityLogMonitor` |
| Delete subscription | `activity-log#/Monitors/deleteActivityLogMonitor` |
| List subscriptions | `activity-log#/Monitors/listActivityLogMonitors` |
| Get one subscription | `activity-log#/Monitors/getActivityLogMonitor` |
| Get event history by path | `activity-log#/Device Events/getDeviceMonitorEvents` |
| Download event history | `activity-log#/Device Events/downloadDeviceMonitorEvents` |
| Get event count | `activity-log#/Device Events/getDeviceMonitorEventsCount` |

Limits: max 2 subscriptions, max 25 data model paths each. Rate-limited if > 3 events/5 min. *USP only.*

---

### Fetch device logs

```
POST /networks/{homeWifiId}/logs           # initiate fetch
GET  /networks/{homeWifiId}/logs/{log_id}  # poll status: ONGOING / COMPLETED / FAILED
```

**Swagger:** `activity-log#/Networks/postLogs` / `getLogsStatus`

Uploads logs to an HTTP server or S3 bucket.

---

## Network Device Health

**Microservice:** `device-management`

All of the following use:

```
GET /devices/{deviceId}/status
```

**Swagger:** `device-management#/Device Management/devicesDeviceIdStatusGet`

| Data point | Field |
|---|---|
| Online/offline | `online` |
| IP address | Use mesh API (`home-hub`) or networks API (`device-hub`) instead |
| First seen | `first_seen` |
| Last boot | `last_boot` |
| Last offline | `last_offline` |
| Uptime | Derived from `last_boot` |
| Software version | `sw_version` |
| Hardware version | `hw_version` |
| Model | `model` |

---

## WAN & Router Information

**Microservice:** `device-hub`

### Get WAN info (IP, DNS, DHCP config)

```
GET /devices/{deviceId}/networks
```

**Swagger:** `device-hub#/Networks/devicesDeviceIdNetworksGet`

---

### Get WAN counters (live tx/rx bytes)

```
GET /devices/{deviceId}/wan/counters
```

**Swagger:** `device-hub#/WAN/devicesDeviceIdWanCountersGet`

Also returns WAN PHY rate (max/current bit rate, duplex mode) for Ethernet WAN. *Nokia BB and USP.*

---

### Get WLAN current config

```
GET /devices/{deviceId}/wifi/vaps
```

**Swagger:** `device-hub#/Virtual Access Points/devicesDeviceIdWifiVapsGet`

Returns: SSIDs, WiFi standard, encryption, operating channel.

---

### Get devices connected (all in home network)

```
GET /networks/{homeWifiId}/members
```

**Swagger:** `home-hub#/Members/networksHomeWifiIdMembersGet`

---

### Get single device detailed info

```
GET /networks/{homeWifiId}/member_profiles/{memberId}
```

**Swagger:** `station-profiles#/Station profile/networksHomeWifiIdMemberProfilesMemberIdGet`

---

## WLAN Configuration

**Microservice:** `device-hub`, `home-hub`

### Set WLAN config (SSID name, password, encryption)

```
PATCH /devices/{deviceId}/wifi/vaps
```

**Swagger:** `device-hub#/Virtual Access Points/devicesDeviceIdWifiVapsPatch`

Config propagates from root to extenders automatically on mesh networks.

---

### Modify WiFi network (SSID name + password, home-level)

```
PATCH /networks/{homeWifiId}/wifi/vaps
```

**Swagger:** `home-hub#/WiFi VAPs/networksHomeWifiIdWifiVapsPatch`

---

### Manage WiFi (SSID split, name, password)

```
PATCH /networks/{homeWifiId}/main_wifi
```

**Swagger:** `home-hub#/Main WiFi/networksHomeWifiIdMainWifiPatch`

*Third-party Home Agent CPEs only.*

---

### Restart WiFi radio

```
POST /devices/{deviceId}/wifi/radios/{radioId}/reset
```

**Swagger:** `device-hub#/WiFi Radios/devicesDeviceIdWifiRadiosIdResetPost`

---

## Reboot & Factory Reset

**Microservice:** `device-hub`

### Reboot device

```
POST /devices/{deviceId}/system/reboot
```

**Swagger:** `device-hub#/System/devicesDeviceIdSystemRebootPost`

---

### Factory reset device

```
POST /devices/{deviceId}/system/factory
```

**Swagger:** `device-hub#/System/devicesDeviceIdSystemFactoryPost`

Usually only the root needs to be reset. Extenders don't store much local data.

---

## Parental Controls

**Microservices:** `device-hub`, `home-hub`, `station-profiles`

### Get firewall / parental control capability

```
GET /devices/{deviceId}/firewall/capability
```

**Swagger:** `device-hub#/Firewall/getFirewallCapability`

Returns which parental control method the device supports.

---

### Get family profiles (Nokia BB devices)

```
GET /devices/{deviceId}/firewall/profile
```

**Swagger:** `device-hub#/Firewall/devicesDeviceIdFirewallProfileGet`

---

### Family profile CRUD (third-party USP)

```
GET    /networks/{homeWifiId}/groups
GET    /networks/{homeWifiId}/groups/{groupId}
PUT    /networks/{homeWifiId}/groups/{groupId}
DELETE /networks/{homeWifiId}/groups/{groupId}
```

**Swagger:** `station-profiles#/Stations group/networksHomeWifiIdGroupsGet` etc.

---

### Rules management (schedules)

```
POST   /networks/{homeWifiId}/groups/{groupId}/rules
DELETE /networks/{homeWifiId}/groups/{groupId}/rules
DELETE /networks/{homeWifiId}/groups/{groupId}/rules/{ruleId}
PATCH  /networks/{homeWifiId}/groups/{groupId}/rules/{ruleId}
```

**Swagger:** `station-profiles#/Stations group/...`

---

### Member management (add/remove from profile)

```
POST   /networks/{homeWifiId}/groups/{groupId}/members
DELETE /networks/{homeWifiId}/groups/{groupId}/members/{mac}
```

**Swagger:** `station-profiles#/Stations group/...`

---

### Pause / resume internet for a device

```
PATCH /networks/{homeWifiId}/members/{id}
GET   /networks/{homeWifiId}/members
GET   /networks/{homeWifiId}/members/{id}
```

**Swagger:** `home-hub#/Members/networksHomeWifiIdMembersIdPatch`

*For Nokia BB: use CGI parental control instead.*

---

## Historical Statistics

**Microservice:** `stats`

### Historical WAN rates (broadband rates)

```
GET /networks/{networkId}/wan/rate
```

**Swagger:** `stats#/WAN Statistics/getWanRates`

Query params: `from`, `to`, `interface` (USP only, for per-WAN filtering).

---

### Historical WAN usage (broadband usage)

```
GET /networks/{networkId}/wan/usage
```

**Swagger:** `stats#/WAN Statistics/getWanUsage`

Returns aggregated Tx/Rx (Kbytes) for the period; give the WAN interface name (Home Agent devices store only the INTERNET WAN). Fixed intervals (last hour/day/week/month): `stats#/WAN Statistics/networksNetworkIdWanUsageAggregatedPost`.

---

### Historical device usage

```
GET /networks/{networkId}/members_usage
```

**Swagger:** `stats#/Station Statistics/getAggregatedStationUsage`

Returns aggregated traffic of all stations for the period. Fixed intervals: `stats#/Station Statistics/networksNetworkIdMembersUsageAggregatedPost`.

---

## Live Traffic

**Microservice:** `device-hub`

### Live WLAN traffic per BSSID

```
GET /devices/{deviceId}/wifi/vaps_stats
```

**Swagger:** `device-hub#/Virtual Access Points/devicesDeviceIdWifiVapsStatsGet`

*USP and TR-069 (root only).*

---

### Live device traffic (per connected station)

```
GET /devices/{deviceId}/stations/usage
```

**Swagger:** `device-hub#/Device Usage/devicesDeviceIdStationsUsageGet`

*Nokia BB (Home Agent) and USP. Some Nokia BB models excluded.*

---

## Network Slicing

**Microservice:** `home-hub`

*Nokia USP-enabled devices only. Max 2 slices per home (configurable).*

| Action | Method | Path | Swagger |
|---|---|---|---|
| Create slice | POST | `/networks/{homeWifiId}/slice` | `home-hub#/Slice/networksHomeWifiIdSlicePost` |
| Update slice | PATCH | `/networks/{homeWifiId}/slice/{sliceId}` | `...SliceSliceIdPatch` |
| Get all slices | GET | `/networks/{homeWifiId}/slice` | `...SliceGet` |
| Delete slice | DELETE | `/networks/{homeWifiId}/slice/{sliceId}` | `...SliceSliceIdDelete` |
| Get slice health | GET | `/networks/{homeWifiId}/slice/{sliceId}/status` | `...SliceSliceIdStatusGet` |
| Get slice stations | GET | `/networks/{homeWifiId}/slice/{sliceId}/stations` | `...SliceSliceIdStationsGet` |
| Get average latency | GET | `/networks/{homeWifiId}/slice/{sliceId}/latency` | `...SliceSliceIdLatencyGet` |
| Get historical latency | GET | `/networks/{homeWifiId}/slice/{sliceId}/historical_latency` | `...SliceSliceIdHistoricalLatencyGet` |

> Create may take 2–3 minutes to respond.

---

## WiFi Radios & Channels

**Microservice:** `device-hub`

### Get channel info

```
GET /devices/{deviceId}/wifi/channels
```

**Swagger:** `device-hub#/WiFi Radios/devicesDeviceIdWifiChannelsGet`

Returns supported bands, channels, channel widths.

---

### Get WiFi radio config

```
GET /devices/{deviceId}/wifi/radios
```

**Swagger:** `device-hub#/WiFi Radios/devicesDeviceIdWifiRadiosGet`

Returns: `auto` (ACS on/off), `channel`, `htmode` (bandwidth), WiFi-7 capability.

---

### Set WiFi radio config

```
PUT /devices/{deviceId}/wifi/radios/{radioId}
```

**Swagger:** `device-hub#/WiFi Radios/devicesDeviceIdWifiRadiosIdPut`

Set `auto`, `channel`, and `htmode` together.

---

### Get channel utilization

```
GET /devices/{deviceId}/wifi/radios/{radioId}/channel_utilization
```

**Swagger:** `device-hub#/WiFi Radios/devicesDeviceIdWifiRadiosIdChannelUtilizationGet`

---

### Get interference data

```
GET /devices/{deviceId}/wifi/interference
```

**Swagger:** `device-hub#/WiFi Radios/devicesDeviceIdWifiInterferenceGet`

*Nokia BB Home Agent, select models (e.g. Beacon 3) only.*

---

## Support Operations

**Microservice:** `device-hub`, `activity-log`

### Reset admin password (to sticker default)

```
POST /devices/{deviceId}/router/ui/reset_password
```

**Swagger:** `device-hub#/Router/devicesDeviceIdRouterUiResetPasswordPost`

---

### Reset WiFi password (to sticker default)

```
POST /devices/{deviceId}/wifi/vaps/{id}/reset_password
```

**Swagger:** `device-hub#/Virtual Access Points/devicesDeviceIdWifiVapsIdResetPasswordPost`

---

### Get SSID password policy

```
GET /devices/{deviceId}/password_policy
```

**Swagger:** `device-hub#/Password Policy/getPasswordPolicy`

*Nokia USP devices only.*

---

## Device Provisioning

**Microservice:** `device-provisioning`

### Get count of provisioned devices

```
GET /devices/
```

**Swagger:** `device-provisioning#/devices/devicesGet`

---

### Provision a single device

```
POST /devices/{mac}
```

**Swagger:** `device-provisioning#/devices/updateDeviceCredential`

**Body fields:**

| Field | Required | Notes |
|---|---|---|
| `username` | Yes | Device MAC, uppercase hyphenated |
| `password` | Conditional | Required unless TR-069 only |
| `oui` | Conditional | Required for TR-069 |
| `pc` (product class) | Conditional | Required for TR-069 |
| `sn` (serial number) | Conditional | Required for TR-069; needed for extender pre-pairing |
| `shard_id`, `shard_assignment_reason` | No | Shard platforms only |

**Query parameters:** `nwcc` (default `true`: add to Corteca), `acs` (default `false`: add to the TR-069 manager), `derive` (default `false`: hash the password).

---

### Bulk provision (CSV upload)

```
POST /devices
```

**Swagger:** `device-provisioning#/Provisioning/updateCredentials`

---

### Bulk de-provision (CSV upload)

```
DELETE /devices
```

**Swagger:** `device-provisioning#/Provisioning/deleteAllCredentials`

---

### Delete single device from provisioning list

```
DELETE /devices/{mac}
```

**Swagger:** `device-provisioning#/Provisioning/deleteCredentials`

Query: `nwcc` (default `true`) and `acs` (default `false`) — both required; `force=true` disconnects MQTT immediately.

---

### Validate provisioning status

```
POST /validate
```

**Swagger:** `device-provisioning#/Provisioning/validateCredentials`

**Authorization header:** `Basic {base64(MAC:password)}`

---

### Change tenant ID of provisioned device

```
PATCH /devices/{mac}
```

**Swagger:** `device-provisioning#/devices/updateTenantdevice`

Header: `X-REALM_ID: <sourceTenant>`. Body: `{ "tenant_id": "<targetTenant>", "shard_id": n, "shard_assignment_reason": "..." }`. Query `nwcc` / `acs`.  
Pre-condition: no CustomerID associated.

---

### Download unauthenticated device list

```
GET /reports
```

**Swagger:** `device-management#/Reports/reportsGet` (owner of the platform only; not for tenants on multi-tenant platforms)

Returns CSV: `client_id`, `username`, `password`, `IP`, `port`, `created_at`.

---

## Device Association

**Microservice:** `subscribers`

### Associate device(s) with a CustomerID

```
POST /subscribers
```

**Swagger:** `subscribers#/Subscribers/addSubscriber`

**Body:**

```json
{
  "uuid": "customer-id",
  "home_wifi_id": "AA-BB-CC-DD-EE-FF",
  "name": "optional name",
  "email": "optional@email.com"
}
```

**Customer ID constraints:** lowercase alphanumeric + `_` + `-`; max recommended 10 chars.

---

### Bulk associate (CSV upload)

```
POST /subscribers/upload
```

**Swagger:** `subscribers#/Subscribers/uploadSubscribers` (CSV, multipart)

---

### Add device to existing home network

```
PATCH /subscribers/{uuid}
```

**Swagger:** `subscribers#/subscribers/updatesSubscription`

---

### Get CustomerID by device MAC

```
GET /subscribers?network_id={networkId}
```

**Swagger:** `subscribers#/Subscribers/getSubscriberByNetworkId`

---

### Get association status by CustomerID

```
GET /subscribers/{uuid}
```

**Swagger:** `subscribers#/Subscribers/getSubscriber`

---

### Update CustomerID or add devices

```
PUT /subscribers
```

**Swagger:** `subscribers#/Subscribers/updateSubscriber`

---

### Delete subscriber (all data)

```
DELETE /subscribers/{uuid}
```

**Swagger:** `subscribers#/Subscribers/deleteSubscriber`

---

### Bulk delete subscribers (CSV)

```
DELETE /subscribers/upload
```

**Swagger:** `subscribers#/Subscribers/bulkDissociation`

CSV columns: `uuid`, `devices` (semicolon-separated MACs). Leave `devices` empty to delete all. Max 5 MB. Timeout: 180 s min.

---

### De-associate single device from CustomerID

```
DELETE /subscribers/{uuid}/devices/{deviceId}
```

**Swagger:** `subscribers#/Subscribers/deleteAnExtenderDevice`

If `deviceId` is root, all extenders are also removed.

---

### De-associate all devices from CustomerID

```
DELETE /subscribers/{uuid}/devices
```

**Swagger:** `subscribers#/Subscribers/deletesTopologyAndDevicesOfTheSubscriber`

---

### Delete single device from home network topology

```
DELETE /networks/{homeWifiId}/topology/{deviceId}
```

**Swagger:** `home-hub#/Topology/networksHomeWifiIdTopologyDeviceidDelete`

Query params: `check_status=true` (only if offline), `factory_reset=true` (reset before delete).

---

### Delete entire home network topology

```
DELETE /networks/{homeWifiId}/topology
```

**Swagger:** `home-hub#/Topology/networksHomeWifiIdTopologyDelete`

Query param: `factory_reset=true`.

---

## Device Claim

**Microservice:** `subscribers`

### Check if device is claimed

```
GET /subscribers/claimable_devices/{deviceId}
```

**Swagger:** `subscribers#/Subscribers/getDeviceAssociationStatus`

Can be called **without an access token**. Returns only claimed/unclaimed, no subscriber info.

---

### Associate device to end-user account (claim)

```
POST /subscribers/{uuid}/claim
```

**Swagger:** `subscribers#/Claim/claimDevice`

Called by mobile app after account creation and email verification.

---

## Campaigns

**Microservice:** `scheduler`

> **Note:** Paths use `/schedules` (not `/rules` as some older docs may show).

### Schedule CRUD

```
GET    /schedules                          # list all schedules (filter: ?type=RDOF &action=INSTALL_CONTAINER)
POST   /schedules                          # create schedule
GET    /schedules/{schedule_id}            # get one schedule
PATCH  /schedules/{schedule_id}            # update schedule
DELETE /schedules/{schedule_id}            # delete schedule
PUT    /schedules/{schedule_id}/pause      # pause or unpause (body: {"pause": true})
```

**Schedule body fields:**

| Field | Description |
|---|---|
| `name` | Schedule name |
| `enabled` | true/false |
| `cron` | Cron expression (unix epoch int) |
| `time_zone` | e.g. `"Asia/Kolkata"` |
| `type` | `RDOF` (FCC) or other |
| `action` | `INSTALL_CONTAINER`, `UPGRADE_FIRMWARE`, etc. |
| `data` | Action-specific data (`test_type`, `max_rx_rate`, etc.) |
| `events` | Trigger on device events: `["NEW_DEVICE"]` |
| `apply_on_boot` | Apply when device boots |
| `duration_in_hours` | Campaign window duration |
| `repeat` | Event-based: `true` = run on every matching event; `false` = run once per device until it completes |
| `repeat_on_bootstrap` | Event-based: run again on every bootstrap event |
| `batch_size`, `action_timeout_in_sec` | Throttling |

**Actions and `action_data`:** `INSTALL_CONTAINER` (`app_uuid`, `version`), `UNINSTALL_CONTAINER` (`app_uuid`), `SET_STATE_CONTAINER` (`app_uuid`, `state` Idle/Active), `UPDATE_FIRMWARE` (`provisioned_id(s)`, `models`, `firmware_versions`, `to_version`, `activate_immediately`, `firmware_bank`, `coordinated_download`), `PUSH_CONFIGURATION` (`provisioned_id`, `models`, `firmware_versions`, `version`), JavaScript (`provisioned_ids`, `input_text`), USP operation (operation id).

**Coordinated firmware upgrade** (whole home at once, leaves before root, download and activate at different times): first create a hidden `ACTIVATE_FIRMWARE` schedule (`multistage_schedule: true`, `stage_name: "activate"`, `previous_stage_name: "download"`, `hidden: true`), then the `UPDATE_FIRMWARE` schedule (`stage_name: "download"`, `activate_immediately: false`, `coordinated_download: true`, `additional_schedules: [<activate schedule id>]`). Use the download schedule for stats, trends and reports.

Campaigns are USP only. Provisioned ids come from `upgrader` `/provision` (see [Firmware Upgrade](#firmware-upgrade)) or `extension-management` `/provision`.

**Campaign types:** firmware upgrade, configuration push, JavaScript scripting (zero-touch onboarding), RDOF speed testing.

### Device assignment

```
GET    /schedules/{schedule_id}/devices                      # list devices in schedule
POST   /schedules/{schedule_id}/devices                      # add devices (CSV or model filter)
DELETE /schedules/{schedule_id}/devices/{device_id}          # remove device from schedule
```

### Reports & trends

```
GET /schedules/{schedule_id}/reports                         # CSV report for schedule
GET /schedules/{schedule_id}/devices/{device_id}/reports     # per-device report
GET /schedules/{schedule_id}/trends                          # intent trends (params: from, to)
GET /schedules/{schedule_id}/compliance                      # compliance score (Nokia BB only)
```

### Configuration

```
POST /configs                              # create scheduler config (e.g. latency_server_url for RDOF)
```

---

## Subscriber Account Management

**Microservice:** `auth`

*Keycloak-based subscriber (end-user) accounts. Mainly used by the Nokia WiFi mobile app.*

| Action | Method | Path | Swagger |
|---|---|---|---|
| Create subscriber account | POST | `/credentials/subscribers` | `auth#/credentials/newSubscribersCredentials` |
| Reset subscriber password (email link) | PUT | `/credentials/reset-password` | `auth#/credentials/resetPassword` |
| Update name / email / password | PATCH | `/credentials/{user_uuid}` | `auth#/Credentials/changesCredentials` |
| Delete subscriber account | DELETE | `/credentials/{user_uuid}` | `auth#/credentials/deletesCredentials` |
| Get credentials from UUID | GET | `/credentials/{user_uuid}` | `auth#/credentials/getsCredentialsByUserUuid` |

---

## Kafka Data Ingestion

**Microservice:** `data-ingestion` (service `hw-data-ingestion`)

*Optional service; not on every (multi-tenant) platform. Ask Nokia to enable it. Corteca is the Kafka **producer**; the operator's system is a plain Kafka consumer.*

These calls switch the feed **per tenant and topic** on the producer side. The tenant comes from the bearer token (no tenant header). They do not create Kafka ACLs or consumer groups.

| Action | Method | Path | Swagger |
|---|---|---|---|
| List topics this deployment allows | GET | `/data-ingestion/subscribe/topics` | `data-ingestion#/Data Ingestion/getAvailableTopics` |
| List topics the tenant is subscribed to | GET | `/data-ingestion/subscribe` | `data-ingestion#/Data Ingestion/getSubscribedTopics` |
| Subscribe (start publishing) | POST | `/data-ingestion/subscribe` | `data-ingestion#/Data Ingestion/subscribeDataIngestion` |
| Unsubscribe (stop publishing) | POST | `/data-ingestion/unsubscribe` | `data-ingestion#/Data Ingestion/unsubscribeDataIngestion` |

**Subscribe / unsubscribe body:**

```json
{ "topics": ["network-alarms", "l1-events", "station-info"] }
```

Responses: `200` accepted, `401` bad token, `500` `{ "message": "..." }`. The GET calls return `{ "topics": [...] }`.

Subscribing has no effect if the flow is switched off at deployment level (`DATAINGESTION_*_ENABLED=false`), or if the topic is not in `AVAILABLE_TOPICS`.

### Topics

| Topic (default name) | Env override | Carries |
|---|---|---|
| `nokia-device-metrics` | `KAFKA_LIVE_DATA_TOPIC` | Periodic AP metrics: radios, STAs, channels, geo, MLO radios |
| `network-alarms` | `KAFKA_LIVE_NETWORK_ALARM_TOPIC` | Device / network alarms |
| `station-info` | `KAFKA_LIVE_STATION_INFO_TOPIC` | Station `associated` / `disassociated` / `fp_change` / `ip_changed` |
| `l1-events` | `KAFKA_LIVE_L1_EVENTS_TOPIC` | L1 activity log (API and CPE operations) |
| `l2-events` | `KAFKA_LIVE_L2_EVENTS_TOPIC` | L2 WiFi optimization / configuration events |
| `l1-custom-events` | `KAFKA_LIVE_CUSTOM_EVENTS_TOPIC` | Operator-defined USP value-change events |
| `network-custom-alarms` | `KAFKA_LIVE_CUSTOM_ALARM_TOPIC` | Operator-defined USP threshold alarms |
| `custom-bulk` | `KAFKA_LIVE_CUSTOM_BULK_EVENTS_TOPIC` | Operator-defined USP bulk data |
| `network-history` | `KAFKA_LIVE_NETWORK_HISTORY_TOPIC` | Network history messages |
| `slice_latency_reports` | `KAFKA_LIVE_SLICE_LATENCY_REPORT_TOPIC` | Network-slice station latency |
| `slice-health-status-change` | `KAFKA_LIVE_SLICE_HEALTH_STATUS_TOPIC` | Network-slice health changes |

Topics are shared across tenants (not tenant-prefixed); identity is in the payload: `tenantId` / `tenant_id`, `subscriberId` / `uuid`, a device MAC field (`deviceId`, `mac_address`, `primMacAddress`, `network_id`…), and `serialNumber` (always present, `null` unless `ENABLE_SERIAL_NUMBER_IN_TOPICS=true` and resolvable).

### Main payload fields

| Topic | Fields |
|---|---|
| `network-alarms`, `network-custom-alarms` | `deviceId`, `entity`, `category`, `severity`, `message`, `createdTime`, `updatedTime`, `tenantId`, `subscriberId`, `serialNumber` |
| `l1-events` | `date`, `traceId`, `networkId`, `deviceId`, `memberId`, `service`, `operation`, `status`, `origin {id, type}`, `data`, `responseData`, `tenantId`, `subscriberId`, `serialNumber` |
| `l2-events` | `primMacAddress`, `bssid`, `messageType`, `tags`, `message`, `timeStamp`, `tenantId`, `subscriberId`, `serialNumber` |
| `nokia-device-metrics` | `tenantId`, `subscriberId`, `mac_address`, `sourceType`, `zoneTag`, `reportPeriod`, `createdAt`, `ap_manufacturer`, `radio_interface[]`, `channel_info[]`, `geo_location`, `mld_radio_interface[]`, `serialNumber` |
| `station-info` | `event`, `tenant_id`, `uuid`, `medium`, `mac`, `network_id`, `device_id`, `ssid`, `bssid`, `ip`, `ipv6[]`, `channel`, `timestamp`, `fp_info`, `capabilities`, `reason_code`, `serialNumber` (of the gateway) |
| `l1-custom-events` | `deviceId`, `tenantId`, `subscriberId`, `message.paramPath`, `message.paramValue`, `createdTime`, `serialNumber` |
| `custom-bulk` | `deviceId`, `tenantId`, `subscriberId`, `subscriptionId`, `bulkReportsJson`, `createdTime`, `serialNumber` |
| `network-history` | `deviceId`, `tenantId`, `message`, `createdTime`, `serialNumber` |
| `slice_latency_reports` | `tenant_id`, `slice_name`, `home_wifi_id`, `slice_latency[] {mac, time_stamp, min, max, avg}`, `serialNumber` |
| `slice-health-status-change` | `home_wifi_id`, `tenant_id`, `slice_healths[]`, `serialNumber` |

### Consumer notes

- Serialization is set by the producer's Spring profile: JSON (`local`, `staging`, `staging_without_ssl`), Confluent Avro with Schema Registry (`confluent_avro`, `local_confluent_avro`), or Avro with a fixed schema id in the Confluent wire header and no registry (`custom_mm_avro`, `confluent_mm_avro`, SASL_SSL). Confirm the profile before writing a consumer.
- Kafka record keys are `null`; no ordering across partitions; no backfill. Consumer groups and offsets are the consumer's job.
- Exchange before go-live: bootstrap servers, security protocol (PLAINTEXT / SSL / SASL_SSL, often OAUTHBEARER), certificates or OAuth material, ACLs, topic names, serialization and schema ids.

---

## L1 Problem Finder

**Microservice:** `measures`

### Get active problems (recommendations)

```
GET /networks/{homeWifiId}/recommendations
```

**Swagger:** `measures#/Recommendations/networksHomeWifiIdRecommendationsGet`

For live-data-based problems: run diagnostics first (`POST /networks/{homeWifiId}/diagnostics`), wait for completion, then call this.

---

### Get problems history

```
GET /networks/{homeWifiId}/recommendations/history
```

**Swagger:** `measures#/Recommendations/networksHomeWifiIdRecommendationsHistoryGet`

---

### Get/Set global problem finder configuration

```
GET /config/recommendations
PUT /config/recommendations
```

**Swagger:** `measures#/Recommendations/configRecommendationsGet` / `configRecommendationsPut`

Config fields: enable/disable problem types, `visible_to_user` flag, sample duration, event count thresholds.

---

### Get/Set per-user problem finder settings

```
GET   /networks/{homeWifiId}/config/recommendations
PATCH /networks/{homeWifiId}/config/recommendation/{recommendationId}
```

**Swagger:** `measures#/Recommendations/networksHomeWifiIdConfigRecommendationsGet`

Use `ignore` to suppress all problems for a subscriber; `ignored_devices` for a specific device.

---

## API Notifications

**Delivery:** HTTPS POST to operator-configured URL.  
**Auth:** HTTP Basic (predefined username/password).  
**Retry:** 3 retries, then cache for 4 hours. Timeout: 2 seconds per request.  
**Batch size:** Up to 20 events per POST, sorted oldest first.

### Supported events

| Event | Trigger |
|---|---|
| `DEVICE_ADDED` | New device onboarded, or subscriber claims device |
| `DEVICE_DELETED` | Device deleted via API |
| `DEVICE_CONNECTED` | Device connects to Home Controller |
| `FOUND_UNPROVISONED_DEVICE` | Unprovisioned device tries to authenticate (dedicated platforms only) |

### Sample payload

```json
[
  {
    "event": "DEVICE_ADDED",
    "event_time": "2019-07-26T10:55:28.693Z",
    "home_wifi": "AA-BB-CC-DD-EE-FF",
    "uuid": "subscriber-uuid",
    "device_id": "AA-BB-CC-DD-EE-FF"
  },
  {
    "event": "FOUND_UNPROVISONED_DEVICE",
    "device_id": "AA-BB-CC-DD-EE-FF",
    "password": "device-password",
    "ip_addr": "203.0.113.1",
    "port": "8883",
    "event_time": "2019-07-26T10:55:28.693Z"
  }
]
```

### Get pending/missed notifications

```
GET /subscribers/queued_devices
```

**Swagger:** `subscribers#/OssBss Event/getsQueuedDevices`

---

## Data Privacy

**Microservice:** `home-hub`

| Action | Method | Path | Swagger |
|---|---|---|---|
| Get data collection status | GET | `/networks/{homeWifiId}/privacy_data/status` | `home-hub#/Privacy Data/networksHomeWifiIdPrivacyDataStatusGet` |
| Enable data collection | PUT | `/networks/{homeWifiId}/privacy_data/status` | `...StatusPut` |
| Disable data collection | PUT | `/networks/{homeWifiId}/privacy_data/status` | Same endpoint, different body |
| Get collected private data (CSV) | GET | `/networks/{homeWifiId}/privacy_data` | `...networksHomeWifiIdPrivacyDataGet` |

*Nokia BB (Home Agent) and USP only.*

---

## Advanced Device Management — Nokia CGI

**Microservice:** `device-hub`

CGI calls are wrapped in a REST POST to:

```
POST /devices/{deviceId}/router/management
```

**Body structure:**

```json
{
  "payload": {
    "data": "act=SetLedGlb&EnableGbl=1",
    "headers": { "Content-Type": "application/x-www-form-urlencoded" },
    "id": "any-string",
    "method": "GET | POST",
    "resource": "cgi-script-name.cgi"
  }
}
```

**Success response:** `{"result": 0, "reason": 0}`

---

### Onboarding readiness check

```
resource: login_app.cgi?sts
method:   GET
```

Response fields: `mesh`, `onboard`, `gwsnum` (serial), `gwready`.

---

### WiFi onboarding (set SSID + password)

```
resource: whw_onboarding_app.cgi
method:   POST
data:     act=ConfigWhwPswd&pswdNew=...&wl_ssid=...&wpaKey=...
```

**Password rules:** 8–24 chars, alphanumeric + `!#+,-./:=@_`, first char not special, at least 2 character classes.

---

### Extender onboarding

```
resource: whw_zerotouchonb_app.cgi
method:   POST
data:     act=AddBeacon&BeaconSrn=ALCL11113333
```

### Extender onboarding status poll

```
resource: whw_zerotouchonb_status_app.cgi?gmode=check|start|poll
method:   GET
```

Status progression: `NotDetected` → `NotConnected` → `Connected` → `Configured` → `Connection_Good/Bad/Average`

---

### LED control

**Global:**
```
resource: ledctrl_app.cgi
data:     act=SetLedGlb&EnableGbl=1
```

**Per device:**
```
resource: ledctrl_app.cgi
data:     act=SetLedMac&MacAddr=AA:BB:CC:DD:EE:FF&Enable=1
```

**Status:**
```
resource: ledctrl_status_app.cgi
method:   GET
```

---

### Guest WiFi

```
resource: wlan_config_app.cgi
data:     act=ConfigWhwGuest&enable=1&wl_ssid=GuestNet&wpaKey=pass&dura=240&iso=0&accessType=password
```

`dura=0` = permanent; `dura=N` = expires after N minutes.

---

### Networking mode (bridge/RGW)

```
resource: whw_beacon_mode_app.cgi
data:     act=setWorkMode&brEnable=1   (bridge) / brEnable=0 (RGW)
```

**Status:**
```
resource: whw_beacon_mode_app.cgi?getWorkMode
```
Response: `{"workMode": "RGW" | "AP_Bridge"}`

---

### WAN connection mode (DHCP/PPPoE/static)

```
resource: whw_beacon_mode_app.cgi
data:     act=WanConnEdit&type=dhcp&oid=1
          act=WanConnEdit&type=pppoe&pppoe_username=x&pppoe_password=x&oid=1
          act=WanConnEdit&type=static&ipAddr=...&subnetMask=...&defGateway=...&priDns=...&secDns=...&oid=1
```

---

### Static IP reservation

**Add:**
```
resource: lan_ipv4_app.cgi
data:     act=Add&bindmac=AA:BB:CC:DD:EE:FF&bindip=192.168.1.100
```

**Delete:**
```
data: act=Del&oid=5
```

**List:** `GET dhcpv4_server_status_app.cgi`

---

### Port forwarding

**Add:**
```
resource: portmapps_app.cgi
data:     act=Add&wanif=ip,1,1,1&en_map=1&proto=TCP&serverIp=192.168.1.60&nat_value=1&etPortStart=8080&etPortEnd=8080&inPortStart=80&inPortEnd=80
```

**List:** `GET portmapps_status_app.cgi`

---

### Custom DNS

```
resource: wan_config_app.cgi
data:     act=CustomDNS&oid=1&type=dhcp&priCusDns=8.8.8.8&secCusDns=8.8.4.4&enCusDns=1
```

**List:** `GET wan_list_app.cgi?gmode=DNS` *(unauthenticated)*

---

### UPnP

```
resource: upnp_app.cgi
data:     act=setUpnpMode&upnpEnable=1
```

**Status:** `GET upnp_status_app.cgi`

---

### Parental control (Nokia BB CGI)

**Base CGI:** `parental_ctrl_nok_app.cgi`

| Operation | `act` value | Key params |
|---|---|---|
| Create/modify profile | `NPCSetProfile` | `pid`, `profileName`, `internetCtrl` |
| Create/modify schedule | `NPCSetSchedule` | `parentid`, `schid`, `schEnable`, `schBedtime`, `startTime`, `endTime`, `dayOfWeek` |
| Move device to profile | `NPCMoveDevice` | `srcPid`, `destPid`, `devIdx` |
| Delete schedule | `NPCDeleteSchedule` | `parentid`, `schid` |
| Delete device from profile | `NPCDeleteDevice` | `srcPid`, `devIdx` |
| Delete profile | `NPCDeleteProfile` | `srcPid` |

**Status GET:** `parental_ctrl_nok_status_app.cgi?gmode=getallinfo|allgrpnames|allgrpcnt|homegrp|onegrpidx&gpid=N`

**Day of week:** 0=Sunday, 1=Monday, … 6=Saturday

---

### FWA/FastMile device info

```
resource: device_info_status_app.cgi
method:   GET
```

Returns: `IMEI`, `ProductClass`, `SerialNumber`, `HardwareVersion`, `SoftwareVersion`, `UpTime`, active device counts.

---

### FastMile statistics (SIM, 5G/LTE)

```
resource: fastmile_stats_app.cgi
method:   GET
```

Returns: `sim_cfg` (Status, IMSI, ICCID), `cell_5G_stats_cfg` (PCI, Band, SNR, RSRP, NetworkInUse), `cell_LTE_stats_cfg`.

---

### APN details

```
resource: apn_status_app.cgi
method:   GET
```

Returns: `MNC`, `MCC`, `APN`, `APNType`, `Protocol`.

---

### Geo-location

```
resource: location_app.cgi
method:   POST (set) / GET (read)
```

---

## Advanced Device Management — USP/TR-069

**Microservice:** `device-hub` (path prefix `/devicehub`)

*USP and TR-069 managed CPEs only.*

### Advanced radio settings

```
GET /devices/{deviceId}/wifi/radios
PUT /devices/{deviceId}/wifi/radios/{radioId}
```

**Swagger:** `device-hub#/WiFi Radios/devicesDeviceIdWifiRadiosGet` / `devicesDeviceIdWifiRadiosIdPut`

Enable/disable, channel + bandwidth, operating standard, Tx power, max associated devices.

---

### Advanced SSID settings

```
GET   /devices/{deviceId}/wifi/vaps
PATCH /devices/{deviceId}/wifi/vaps/{id}
PUT   /devices/{deviceId}/wifi/vaps/{id}
```

**Swagger:** `device-hub#/Virtual Access Points/devicesDeviceIdWifiVapsGet` / `…VapsIdPatch` / `…VapsIdPut`

Enable/disable SSID, security mode and key, WMM, name, WPS (some models), network type (normal / guest / IoT — 2.4 GHz only), max devices.

---

### Port forwarding

```
GET    /devices/{deviceId}/port_forwarding
POST   /devices/{deviceId}/port_forwarding
PUT    /devices/{deviceId}/port_forwarding/{id}
DELETE /devices/{deviceId}/port_forwarding/{id}
```

**Swagger:** `device-hub#/Port Forwarding Rules`

---

### LAN DHCP server settings

```
GET/PATCH              /devices/{deviceId}/dhcpv4_server                 # enable/disable DHCPv4 server
GET/PATCH              /devices/{deviceId}/dhcpv6_server                 # enable/disable DHCPv6 server
GET/POST/PATCH/DELETE  /devices/{deviceId}/networks/{id}/dhcpv4_server   # pool: min/max address, lease time, netmask
GET                    /devices/{deviceId}/leases[/{id}]                 # DHCP v4/v6 leases
```

**Swagger:** `device-hub#/DHCP`

---

### LAN IP address and subnet mask

```
PATCH /devices/{deviceId}/networks/{id}/dhcpv4_server
```

**Swagger:** `device-hub#/DHCP/devicesDeviceIdNetworksIdDhcpv4ServerPatch`

Set `ip_address` and `ip_netmask`. The LAN IP must be inside the subnet and outside the DHCP range. Reboot the CPE afterwards.

---

### Static IP for a station

```
GET    /devices/{deviceId}/networks/{id}/static_address                         # list
POST   /devices/{deviceId}/networks/{id}/static_address                         # assign (use "enable" to unset)
PUT    /devices/{deviceId}/networks/{id}/static_address/{station_mac_address}
DELETE /devices/{deviceId}/networks/{id}/static_address/{station_mac_address}
```

**Swagger:** `device-hub#/DHCP/devicesDeviceIdNetworksIdStaticAddressPost` / `…StaticAddressGet`

---

### WAN settings

```
GET    /devices/{deviceId}/networks          # read all WAN/LAN interfaces
GET    /devices/{deviceId}/networks/{id}
PUT    /devices/{deviceId}/networks/{id}     # update WAN (USP only)
DELETE /devices/{deviceId}/networks/{id}     # delete WAN interface (USP only)
GET    /devices/{deviceId}/networks/{id}/status
```

**Swagger:** `device-hub#/Networks/devicesDeviceIdNetworksGet` / `devicesDeviceIdNetworksIdPut` / `devicesDeviceIdNetworksIdDelete`

Read: interface type (bridge/router) and service list (Nokia only), name, status, IPv4/IPv6, PPPoE, VLAN, DNS. Update: enable, IP mode (v4/v6/dual), static or DHCP addressing, VLAN, PPPoE credentials, NAT, DNS, default gateway.

---

## QoS / Airtime Management

**Microservice:** `station-profiles`

*Certain third-party CPEs (Home Agent) only.*

### List prioritized devices

```
GET /networks/{homeWifiId}/member_profiles
GET /networks/{homeWifiId}/member_profiles/{memberId}
```

**Swagger:** `station-profiles#/Station profile/networksHomeWifiIdMemberProfilesGet`

---

### Set/reset device prioritization

```
PUT /networks/{homeWifiId}/member_profiles/{memberId}
```

**Swagger:** `station-profiles#/Station profile/networksHomeWifiIdMemberProfilesMemberIdPut`

Body fields: `atf_priority` (`HIGH` to set, `NORMAL` to reset), `atf_duration` (0 = always).

---

## HDM Integration

**Microservice:** `acs-proxy`

Wraps Nokia HDM (TR-069 ACS) operations. HDM is licensed separately. *Nokia Broadband devices only unless noted.*

### Device provisioning in HDM

```
POST   /device                         # provision device into HDM          (acs-proxy#/Device/postDevice)
GET    /device/{acs_device_id}         # validate provisioning             (acs-proxy#/Device/getDevice)
DELETE /device/{acs_device_id}         # delete from HDM                   (acs-proxy#/Device/deleteDevice)
POST   /tenant/{tenant_id}/device/{device_id}   # update tenant of an existing device
```

### Backups, firmware, operation status

```
GET  /devicebackups/{device_id}                         # list backups              (Device Backups/getDeviceBackups)
POST /devicebackups/{device_id}/backup                  # trigger backup            (Device Backups/triggerDeviceBackup)
POST /devicebackups/{device_id}/restore/{backup_id}     # trigger restore           (Device Backups/triggerRestoreWithDownload)
GET  /firmware_images/{device_id}                       # firmware available        (Firmware/getFirmwareImagesList)
POST /firmware_images/{device_id}                       # trigger firmware upgrade  (Firmware/postFirmwareImage)
POST /operations/{operation_id}/                        # status: success / failed / in progress (Operation Status/getOperationStatus)
```

### Device search & retrieval

```
GET /devices                              # search ACS devices (?search=column:value e.g. serial_number:ALCLFC383F22)
GET /devices/{device_id}                  # get device details from ACS
DELETE /devices/{device_id}               # delete device from ACS
```

### Device data access (TR-069 data model browser)

```
GET /devices/{device_id}/config           # full device configuration from ACS
GET /devices/{device_id}/config_tags      # filtered config name/value pairs (?params=[...])
GET /devices/{device_id}/cached_params    # cached parameter tags (?refresh=true &params=[...])
GET /devices/{device_id}/browse/{data_model_path}  # next level of the TR-069 tree, e.g. /browse/Device.
GET /devices/{device_id}/log              # device log: RPCs, results, Informs (?start_dt=2025-09-12%2004:58:38 &size &sort)
GET /devices/{device_id}/firmwares        # firmware history list
```

**Swagger:** `acs-proxy#/ACS/devicesDeviceIdBrowseDataModelPathGet`, `acs-proxy#/ACS/devicesDeviceIdLogGet`

The browse call returns what is in the ACS database (refreshed on reboot, on Get/Set RPCs and by campaigns). Each entry: `id`, `parameterName`, `type` (`object` for branches), `value`, `writable`, `updated`. Log timestamps are GMT+0.

### Device operations

```
PUT  /devices/{device_id}/refresh         # refresh device params in ACS (?full_refresh=true)
POST /devices/{device_id}/system/reboot   # reboot device via ACS
POST /devices/{device_id}/system/factory_reset  # factory reset via ACS
POST /devices/{device_id}/sync_operations   # synchronous TR-069 RPC (Get/Set/Add/Delete)
POST /devices/{device_id}/async_operations  # asynchronous TR-069 RPC; check the result in /log
```

**sync/async_operations body:**
```json
{
  "rpc": "Get",
  "parameters": {
    "parameter": [
      { "name": "string", "type": "string", "value": "string" }
    ]
  }
}
```

### Backup & restore (finepoint only)

```
PUT /devices/{device_id}/system/backup    # trigger backup (body: {backup: {url, fms, username, password}})
PUT /devices/{device_id}/system/restore   # trigger restore with download (body: {restore: {url, ...}})
```

---

## Analytics Dashboard

**Microservices:** `measures`, `activity-log`

*Needs device events, so TR-069 managed devices are not included.*

| Action | Method | Path | Swagger |
|---|---|---|---|
| List report types | GET | `/reports/types` | `measures#/Reports/getReportTypes` |
| List reports (type, start, end) | GET | `/reports` | `measures#/Reports/getReports` |
| Download report (CSV) | GET | `/reports/{report_id}/download` (the `href` from the list) | `measures#/Reports/downloadReport` |
| Top 100 worst devices for a type and day | GET | `/reports/types/{report_type}/ranking` | `measures#/Reports/getReportRanking` |
| Quality indicators of a device | GET | `/devices/{deviceId}/quality_indicators` | `measures#/WiFi health - Quality/devicesDeviceIdQualityIndicatorsGet` |
| Quality indicators of the network | GET | `/networks/{homeWifiId}/quality_indicators` | `measures#/WiFi health - Quality` |
| Device connection activity | GET | `/networks/{networkId}/devices/{deviceId}/connection_activity` | `activity-log#/Networks/getDeviceConnectionActivity` |

**Ranking:** `from`/`to` one day apart, `page=1`, `size=100`.

**Quality indicators:** overall, coverage, OBSS and noise, computed hourly; filter by band, start, end (default last 24 h, max 30 days). A missing hour/band, or an empty array, means all Good — or the device was off; check connection activity to tell which. "Good" can include a single threshold breach in the hour.

The "backhaul" report type is only for Nokia and USP devices.

---

## FCC Broadband Compliance

**Microservice:** `scheduler`

FCC RDOF compliance uses the same `/schedules` API (see [Campaigns](#campaigns)) with `type: "RDOF"`.

1. Set speed test config: `PUT /speedtest/configs` with `model: "RDOF"` and `time_duration: 15` seconds
2. Create schedule: `POST /schedules` with `type: "RDOF"` and `data.test_type: "SPEED"`
3. Add devices: `POST /schedules/{schedule_id}/devices`
4. Reports: `GET /schedules/{schedule_id}/reports` and per-device `GET /schedules/{schedule_id}/devices/{device_id}/reports`
5. Compliance score: `GET /schedules/{schedule_id}/compliance` (Nokia BB only)

---

## Backup & Restore

**Microservice:** `upgrader`

*USP and TR-069 managed CPEs; depends on the vendor's `Device.DeviceInfo.VendorConfigFile` support. For HDM without USP, see [HDM Integration](#hdm-integration). A backup can only be restored to the same device.*

| Action | Method | Path | Swagger |
|---|---|---|---|
| Configs available for backup/restore | GET | `/devices/{deviceId}/configs` | `upgrader#/Configs/devicesDeviceIdConfigsGet` |
| Trigger backup | POST | `/devices/{deviceId}/configs/{id}/backup` | `upgrader#/Configs/devicesDeviceIdConfigsIdBackupPost` |
| List backups (kept 30 days by default; TR-069: last one) | GET | `/devices/{deviceId}/backups` | `upgrader#/Configs/devicesDeviceIdBackupsGet` |
| Trigger restore | POST | `/devices/{deviceId}/configs/{id}/restore` | `upgrader#/Configs/devicesDeviceIdConfigsIdRestorePost` |
| Poll operation status | GET | `/devices/{deviceId}/operations/{id}` | `upgrader#/Operations/devicesDeviceIdOperationsIdGet` |

Backup and restore return only an operation id. Status updates depend on the CPE sending its completion event, so keep your own polling timeout.

---

## Firmware Upgrade

**Microservice:** `upgrader`

*Provisioning: USP only (for TR-069 upload the image to the CDS and set the URI in the HDM EUI). Apply/poll: USP and TR-069. An extender needs its own USP agent. For HDM without USP, see [HDM Integration](#hdm-integration).*

| Action | Method | Path | Swagger |
|---|---|---|---|
| Provision a firmware image (upload, or a URL + credentials), per model | POST | `/provision` | `upgrader#/provision/provisionPost` |
| Upload the file for a provision | POST | `/provision/{provision_id}/upload` | `upgrader#/Provision` |
| List provisioned files | GET | `/provision` | `upgrader#/Provision` |
| Delete a provisioned image | DELETE | `/provision/{provision_id}` | `upgrader#/provision/provisionProvisionIdDelete` |
| Provisioned images for this device's model | GET | `/devices/{deviceId}/uploads/{type}` (`type` = firmware) | `upgrader#/Configs/devicesDeviceIdUploadsTypeGet` |
| Firmware images on the CPE (boot, application…) | GET | `/devices/{deviceId}/firmwares` | `upgrader#/Upgrader/devicesDeviceIdFirmwaresGet` |
| Trigger upgrade (provisioned image → CPE firmware object) | PUT | `/devices/{deviceId}/firmwares/{id}` | `upgrader#/Upgrader/devicesDeviceIdFirmwaresIdPut` |
| Poll operation status | GET | `/devices/{deviceId}/operations/{id}` | `upgrader#/Operations/devicesDeviceIdOperationsIdGet` |

`GET/POST /devices/{deviceId}/upgrade` and `/upgrade/{id}` are **deprecated**.

---

## Push Configuration File

**Microservice:** `upgrader`

*Same rules as firmware. Corteca does not read the file: the CPE applies it through a vendor config data model object (one generic object, or one per config type).*

| Action | Method | Path | Swagger |
|---|---|---|---|
| Provision a configuration file, per model | POST | `/provision` | `upgrader#/provision/provisionPost` |
| Delete provisioned file | DELETE | `/provision/{provision_id}` | `upgrader#/provision/provisionProvisionIdDelete` |
| Provisioned config files for this model | GET | `/devices/{deviceId}/uploads/{type}` (`type` = config) | `upgrader#/Configs/devicesDeviceIdUploadsTypeGet` |
| Download a provisioned file | GET | `/provision/{provision_id}/download` | `upgrader#/Provision/provisionProvisionIdDownloadGet` |
| Config objects on the CPE | GET | `/devices/{deviceId}/configs` | `upgrader#/Configs/devicesDeviceIdConfigsGet` |
| Trigger config push | PUT | `/devices/{deviceId}/configs/{id}` | `upgrader#/Configs/devicesDeviceIdConfigsIdPut` |
| Poll operation status | GET | `/devices/{deviceId}/operations/{id}` | `upgrader#/Operations/devicesDeviceIdOperationsIdGet` |

Don't push to or show a CPE config object with `use_for_backup_restore: false` that isn't meant for pushing.

---

## Container Apps Management

**Microservices:** `container-management`, `device-hub`

*USP devices that support `Device.SoftwareModules.` only.*

### On-device container management

| Action | Method | Path | Swagger |
|---|---|---|---|
| Containers available for this device (all versions; group by UUID) | GET | `/containers` | `container-management#/containers/containersGet` |
| Containers on the device | GET | `/devices/{deviceId}/containers/deployment_units` (device-hub) | `device-hub#/Container management/devicesDeviceIdContainersDeploymentUnitsGet` |
| One container's details | GET | `/devices/{deviceId}/containers/deployment_units/{du_id}` (device-hub) | `…DeploymentUnitsDuIdGet` |
| Metadata of active containers | GET | `/devices/{deviceId}/containers/active` | `container-management#/Container management/devicesDeviceIdContainersActiveGet` |
| Autostart / start (`Active`) / stop (`Idle`) | PATCH | `/devices/{deviceId}/containers/deployment_units/{du_id}/execution_units/{eu_id}` (device-hub) | `…DuIdExecutionUnitsEuIdPatch` |
| Install (uuid + version) | POST | `/devices/{deviceId}/containers/deployment_units` | `container-management#/…/devicesDeviceIdContainersDeploymentUnitsPost` |
| Update to another version | PUT | `/devices/{deviceId}/containers/deployment_units/{du_id}` | `…DeploymentUnitsDuIdPut` |
| Uninstall | DELETE | `/devices/{deviceId}/containers/deployment_units/{du_id}` | `…DeploymentUnitsDuIdDelete` |
| Operation status (install/update/uninstall) | GET | `/devices/{deviceId}/operations/{operation_id}` | `container-management#/Operations/devicesDeviceIdOperationsOperationIdGet` |
| Container events history | GET | `/devices/{deviceId}/containers/events` | `…devicesDeviceIdContainersEventsGet` |

Install, update and uninstall return only an operation id.

### Statistics

```
GET /containers/{uuid}/counts     # total installations
GET /containers/{uuid}/limits     # max installation limit
GET /containers/{uuid}/trends     # installed / uninstalled / failed / factory reset / device removed, over a period
```

### Corteca Marketplace

```
GET  /apps/{uuid}/platform                  # available versions / compatibility with CPE firmware (empty for cloud apps)
PUT  /purchase/apps/{uuid}/requests         # purchase workflow; once purchased the app shows in the console
GET  /licenses                              # license details (link to terms)
POST /licenses/{device_id}/applications/{uuid}/revoke
GET  /categories
GET  /status                                # preview / production / prototype
GET  /target_users                          # care agent / network admin / subscriber
```

---

## L2 API

**Microservices:** `ouife`, `fmserver`, `proactive-engine`, `measures`

*Needs events and periodic data, so TR-069 managed devices are not supported. All `ouife` paths end in `/ouifeapi`. A "master of tenants" user passes the tenant in `X-Realm-Id`.*

### Network device metrics (Advanced metrics)

| Data | Path | Swagger |
|---|---|---|
| AP metrics: channel utilization, US/DS traffic, station tx/rx rates | `GET /devices/{deviceId}/inspect/ouifeapi` | `ouife#/devices/getApDetails` |
| MLD BSSID metrics | `GET /devices/{deviceId}/mldbssid/{mld_bssid}/ouifeapi` | `ouife#/devices/getMldbssidDetails` |
| MLD station metrics | `GET /devices/{deviceId}/mldbssid/{mld_bssid}/station/{sta_id}/ouifeapi` | `ouife#/devices/getMLDBssidStationDetails` |
| Affiliated BSSID metrics | `GET /devices/{deviceId}/affbssid/{aff_bssid}/ouifeapi` | `ouife#/devices/getAffliatedBssidDetails` |
| Affiliated station metrics | `GET /devices/{deviceId}/affbssid/{aff_bssid}/station/{sta_id}/ouifeapi` | `ouife#/devices/getAffliatedBssidStationDetails` |

Times in UTC. Last 24 h: 15-min granularity, max 3 h per query. Older: 1-h granularity, up to 7 days per query. MLD / affiliated calls: WiFi 7 USP devices.

### Events & alarms

| Scope | Path | Swagger | Limits |
|---|---|---|---|
| Events, one device or whole cluster (CSV, ≤ 10K rows) | `GET /events/ouifeapi` | `ouife#/events/getEvents` | ≤ 24 h |
| Alarms, one device or cluster (CSV; one row per device + category) | `GET /alarms/{severity}/search/ouifeapi` | `ouife#/alarms/getAlarms` | ≤ 7 days |
| Alarm details (JSON) | `GET /alarms/details/ouifeapi` | | ≤ 7 days |
| Alarm history, cluster (CSV; every status change) | `GET /alarms/history/ouifeapi` | `ouife#/alarms/getAlarmHistory` | ≤ 7 days |
| Steering events, cluster (CSV, per device or raw) | `GET /steering/details/ouifeapi` | `ouife#/steering/getClients` | ≤ 24 h |
| Tenant alarms (JSON) | `GET /alarms/{severity}` (fmserver) | `fmserver#/alarms/getAlarms` | ≤ 7 days |

### Custom alarms (USP)

Threshold alarms on read-only integer TR-181 attributes that change slowly (not e.g. station RSSI). Corteca does not validate the choice.

| Action | Path | Swagger |
|---|---|---|
| Add / update alarm config | `PUT /configalarm/ouifeapi` | `ouife#/ConfigAlarm/addAlarmConfig` |
| List all | `GET /configalarm/ouifeapi` | `ouife#/ConfigAlarm/getAllAlarmConfig` |
| Get one | `GET /configalarm/{alarmConfigCategory}/ouifeapi` | `ouife#/ConfigAlarm/getAlarmConfig` |
| Delete (from devices and cloud) | `DELETE /configalarm/{alarmConfigCategory}/ouifeapi` | `ouife#/ConfigAlarm/deleteAlarmConfig` |
| Custom alarm categories | `GET /alarms/custom/categories/ouifeapi` | |

### DFS statistics

```
GET /devices/{deviceId}/dfs_report/ouifeapi
```

**Swagger:** `ouife#/devices/getDfsSummary` — radar detections; UTC, ≤ 14 days. `ouife#/info/getAllRadarImpactedAps` lists APs hit by radar in the last 24 h inside a geo boundary.

### Device location / summary

```
GET   /devices/{deviceId}/summary/ouifeapi    # location, profile, groups, channel management; root: prohibited channels
PATCH /devices/{deviceId}/location/ouifeapi   # set location
```

**Swagger:** `ouife#/devices/getApSummary` / `updateLocation`

### MLO steering configuration (root, WiFi 7 USP)

```
GET/PUT /devices/{deviceId}/mloSteerEnable/ouifeapi
```

**Swagger:** `ouife#/devices/getMloSteerEnable` / `setMloSteerEnable`

### Prohibited channel configuration (mesh root; applied to all extenders)

```
PATCH /devices/{deviceId}/prohibitedchannel/ouifeapi
```

**Swagger:** `ouife#/devices/updateProhibitedChannel`

### Manual WiFi optimization trigger (mesh root)

```
POST /devices/{deviceId}/optimizewifi/ouifeapi
```

**Swagger:** `ouife#/devices/triggerWifiOptimization` — may change channel, bandwidth and Tx power on every mesh AP, based on the latest periodic report.

### Supported models (L2 license)

```
GET    /info/supportedmodels/ouifeapi                 # models and radio capabilities   (getSupportedModels)
GET    /info/supportedmodels/capabilities/ouifeapi    # capabilities (JSON)              (getModelsCapabilities)
PUT    /info/supportedmodels/capabilities/ouifeapi    # add/update model via CSV, incl. noise bias (updateModelInfo)
DELETE /info/supportedmodels/capabilities/ouifeapi    # delete model config              (deleteModelInfo)
```

### Network device location report (DeploymentReports)

CSV per device: MAC, model, CustomerID, latitude, longitude, area group name (or NULL). For all devices or per area group.

```
POST /reports/generate/ouifeapi                       # body {"type": "devicelocation", "group_id": "<optional area group>"} (generateDeploymentReport)
GET  /reports/{report_id}/ouifeapi                    # {id, tenantId, type, status SUCCESS|IN_PROGRESS|FAILED, time, file_name} (getDeploymentReport)
GET  /reports/{report_id}/download_report/ouifeapi    # download the CSV                       (downloadDeploymentReport)
GET  /reports/ouifeapi                                # all reports; ?report_type=devicelocation &page=0 &size=200 (getAllDeploymentReports)
```

### Area groups (KML)

```
POST /gnp/group/areagroupkml/ouifeapi                    # create area group from a KML polygon   (postAreaGroupKml)
PUT  /gnp/group/{group_id}/areagroupkml/ouifeapi         # update its boundary from a KML file    (updateAreaGroupKml)
GET  /gnp/group/{group_id}/areagroupkml/ouifeapi         # download as KML, with area profile     (getAreaGroupKml)
GET  /gnp/group/{group_id}/download_device/ouifeapi      # CSV of device MACs in the area group   (downloadDevicesPerAreaGroup)
```

`group_id` is the area group's id or name. Create/update take `multipart/form-data` with one file field `kmlFile` (polygon + RRM profile).

### Devices in a geographic box

Box = top-left and bottom-right corners: `tl_latitude`, `tl_longitude`, `br_latitude`, `br_longitude` (required).

```
GET /info/connectivitystatus                    # NOTE: no /ouifeapi suffix   (getConnectivityStatus)
GET /info/dfsradar/detection/ouifeapi           # radar-impacted APs, last 24 h (getAllRadarImpactedAps)
```

| Call | Other query params | Response |
|---|---|---|
| Connectivity status | `filter` `CONNECTED` / `DISCONNECTED` / `BOTH` (default), `date_start` (`yyyy-MM-dd'T'HH:mm:ss` UTC, within 7 days; default last 24 h), `maxDevicesPerStatus` | `{devices: [{connectionStatus, devicesList[]}], state, reason}` |
| Radar-impacted APs | `date_start` (required), `number` (required, max APs returned) | `{aps: [{primMac, name, latitude, longitude, locType, dfsRadarDetectionCount, …}], state, reason}` |

All `ouife` calls accept an optional `X-Realm-Id` header (master-of-tenants users).

### Proactive reboot campaigns

See [Proactive Engine](#proactive-engine). A rule's per-device result report is also available via `measures#/Reports/getReports`.

---

## Onboarding (Third-Party CPE)

**Microservice:** `onboarding`

*Third-party CPEs integrated through the Home Agent only.*

```
GET   /networks/{home_wifi_id}/onboard           # list onboarding processes (?status &state)
POST  /networks/{home_wifi_id}/onboard           # start new onboarding transaction
GET   /networks/{home_wifi_id}/onboard/{id}      # get transaction status
PATCH /networks/{home_wifi_id}/onboard/{id}      # validate/advance transaction (body: {"status": "WAITING"})
```

**POST body:**
```json
{
  "timeout": 0,
  "validation": true,
  "server_id": "string",
  "device_id": "string"
}
```

---

## JavaScript Extension Management

**Microservice:** `extension-management`

*USP-enabled Wi-Fi points only.*

### Execute a provisioned JavaScript API

```
POST /devices/{device_id}/api/{api_id}
```

`api_id` is formed from the target endpoint: e.g. `GET_DEVICEHUB_DEVICES_FINGERPRINT_STATIONS`.  
Body includes `pathVariables`, `queryParams`, `requestBody`, `headers`.

### Provision (manage JavaScript scripts)

```
GET    /provision                          # list all JavaScript metadata
POST   /provision                          # create JavaScript metadata + hooks
GET    /provision/{provision_id}           # get one script's metadata
PATCH  /provision/{provision_id}           # update metadata
DELETE /provision/{provision_id}           # delete
POST   /provision/{provision_id}/upload    # upload JavaScript file (?modules=comma-separated)
```

**POST /provision body fields:**

| Field | Description |
|---|---|
| `name` | Script name |
| `usage` | `generic` or specific use-case |
| `models` | Device models this script applies to |
| `firmwares` | Compatible firmware versions |
| `arguments` | Input argument definitions |
| `hooks` | Trigger conditions: `{ type: "DEVICE_OPERATIONS", apis: [...] }` |
| `enable` | Active state |

**Script package:** webpack-bundled, zipped, runs on Node.js. Entry point:

```js
export async function execute(eurekaClient, deviceId, origin, metaData, input_args) {
  // origin: triggering event, e.g. "BOOT" (event-based schedules)
  // metaData: event payload {device_id, online, usp_device, model, endpoint_id, software_version, role}
  // input_args: { data: [{ key, value }] } (schedule campaigns)
  return new JSResponseDTO(faultCode, faultMessage, payload);
}
```

Run it from a campaign (events such as `BOOTSTRAP`, `NEW_DEVICE` for zero-touch onboarding, or a schedule) with `action_data: { provisioned_ids: [...], input_text: "..." }`, or on devicehub calls via `hooks`.

---

## Event Analyzer

**Microservice:** `event-analyzer`

Tracks and aggregates device event statistics.

```
GET  /event/stats         # get event statistics (?devices=comma-sep-MACs &tenantId=string; max 10 devices)
POST /event/stats         # record an event (body: {deviceId, eventName})
GET  /event/stats/download  # download all stats as CSV (columns: MacAddr, EventName, Count, Timestamps, service)
```

---

## Fault Manager (Tenant Alarms)

**Microservice:** `fmserver`

```
GET /alarms/{severity}    # tenant-level alarms by severity (critical/major/minor/clear/all)
                          # params: date_start, date_end (yyyy-MM-dd'T'HH:mm:ss UTC), device_id, page, size, categories
GET /unsupportedmodels    # list of unsupported device models from S3
```

**Alarm categories:** `lowMemory`, `lowFlash`, `lowRAM`, `wirelessInterface2.4G`, `wirelessInterface5G`, `cloudConnectionLost`, `watchDog`, `zombie`, `cpuUtilization`, `radioUptime`, `noiseInterference2G`, `noiseInterference5G`, `generalErrorMsg`

> Max time range per query: 7 days. Start date must be after 2016-12-31.

---

## Application Management (Container Registry)

**Microservice:** `application-management`

Manages the Corteca application/container registry (apps and their versioned assets).

### Application CRUD

```
GET    /apps                               # list apps (?category &device_model &firmware)
POST   /apps                               # create app (body: {fqdn, name})
GET    /apps/{app-uuid}                    # get app details
PUT    /apps/{app-uuid}                    # update app (body: {categories, description, maintainer_name, maintainer_url, metadata})
DELETE /apps/{app-uuid}                    # delete app
GET    /categories                         # list all app categories
```

### Version management

```
GET    /apps/{app-uuid}/versions           # list all versions
POST   /apps/{app-uuid}/versions           # create version (body: {label, metadata, released, summary})
GET    /apps/{app-uuid}/download-info/{version-label}  # get download info for a version
```

### Asset management

```
GET    /apps/{app-uuid}/assets             # list assets
POST   /apps/{app-uuid}/assets             # upload new asset (multipart/form-data)
GET    /apps/{app-uuid}/assets/{asset-uuid}  # get asset details
PUT    /apps/{app-uuid}/assets/{asset-uuid}  # edit asset (multipart/form-data)
DELETE /apps/{app-uuid}/assets/{asset-uuid}  # delete asset
```

---

## Proactive Engine

**Microservice:** `proactive-engine`

Condition-based automation rules (e.g. reboot if CPU > X%). Multi-tenant: use `X-Realm-Id` header.

### Rules CRUD

```
GET    /rules                              # list all rules
POST   /rules                              # create rule
GET    /rules/{rule_id}                    # get rule
PUT    /rules/{rule_id}                    # full update
PATCH  /rules/{rule_id}                    # update status only (body: {"enabled": true})
DELETE /rules/{rule_id}                    # delete rule
POST   /rules/sync                         # sync rules across shards
GET    /rules/conditions                   # list available condition types and possible values
```

**Rule body fields:**

| Field | Description |
|---|---|
| `type` | Rule action type, e.g. `REBOOT` |
| `name` | Display name |
| `enabled` | Active state |
| `condition` | `{ type: "CPU_USAGE", value: "string" }` — see `/conditions` for options |
| `cron` | Schedule (unix epoch int) |
| `duration_in_hours` | Campaign window |
| `tz` | Timezone e.g. `"Asia/Kolkata"` |
| `wan_threshold` | `{ ul_kbps, dl_kbps }` — only trigger if WAN traffic is below threshold |
| `model` | Filter by device model |
| `maclist` | Comma-separated MAC list |

To target a MAC list, send the CSV as `multipart/form-data`; for a per-model rule send `application/json`. Results are kept 30 days.

### Reports & trends

```
GET /rules/{rule_id}/reports               # execution results for last 30 days (default)
GET /rules/{rule_id}/trends                # trends for a rule (?from &to — ISO 8601, max 30 days)
```

---

## Data Model Access (rest-usp)

**Microservice:** `rest-usp` (no Swagger)

*All USP managed devices. Only the data model supported by the device + firmware combination (learned on first connection) is exposed. TR-069 devices: see [HDM Integration](#hdm-integration) (`/browse`, `/log`, `sync_operations`).*

```
POST /rest-usp/agents/{endpointId}/message?timeout=59&device_id={deviceMac}
```

`endpointId` is the USP endpoint, e.g. `os::089BB9-ALCLEB3F5121` (deployment report column "USP end point ID"). Errors follow the [USP error codes](https://usp.technology/specification/index.htm#sec:error-codes).

| `msgType` | `body.request` | Use |
|---|---|---|
| `GET_SUPPORTED_DM` | `getSupportedDm: { objPaths: ["Device.WiFi."], firstLevelOnly, returnCommands, returnEvents, returnParams }` | Schema |
| `GET` | `get: { param_paths: ["Device.WiFi.Radio.*.Enable"] }` | Values |
| `SET` | `set: { allowPartial, updateObjs: [{ objPath, paramSettings: [{ param, value, required }] }] }` | Write |
| `OPERATE` | `operate: { command: "Device.FactoryReset()", command_key, send_resp, input_args }` | Sync/async commands |
| `ADD` | `add: { allowPartial, createObjs: [{ objPath, param_settings: [...] }] }` | Create instance |
| `DELETE` | `delete: { objPaths: ["Device.LocalAgent.Controller.[EndpointID==\"x\"]."] }` | Delete instance |

Every message: `{ "header": { "msgId": "1234", "msgType": "GET" }, "body": { "request": { ... } } }`.

### Device logs (USP)

| Log | Path | Swagger |
|---|---|---|
| Historical: every SET request/response and sync/async operation result; filter by time, `command_key` or message id | `GET /usp-mqtt-logger/devices/{deviceId}/logs` | `usp-mqtt-logger#/Logs/get_devices__device_id__logs` |
| Live stream (Server-Sent Events): all events except periodic bulk data, requests and responses | `GET /usp-mqtt-logger/devices/{deviceId}/live_logs` | `usp-mqtt-logger#/Logs/get_devices__device_id__live_logs` |

Async operation-complete logs only appear if the device has a subscription for that event.

---

## Corteca AI MCP Server

Endpoint `https://{corteca-host}/ai/mcp` (Streamable HTTP). Every request needs `Authorization: Bearer <token>`; without it the server returns 401. Needs an L1+L2+L3 license.

OAuth discovery / dynamic client registration is **not supported yet**: the client must take manual OAuth settings or a bearer token you supply.

| Option | How |
|---|---|
| A — local/desktop client | Authorization code + PKCE with public client `corteca-ai-mcp-public` (no secret), scopes `openid profile email`. Authorization URL `https://{auth-host}/sso/realms/{realm}/protocol/openid-connect/auth`, token URL `…/openid-connect/token`. Whitelisted redirect URIs: `http://127.0.0.1:3000/callback`, `http://127.0.0.1:8080/callback`, `http://localhost:3118/callback`, `http://localhost:8080/callback`, `http://localhost:8787/callback`, `http://127.0.0.1:19876/mcp/oauth/callback` |
| B — backend | Client credentials with a private client id/secret from Nokia (one per service recommended); no refresh token |
| C — static bearer | Any valid Corteca API token (e.g. from `POST /auth/token`); refresh it yourself |

Tools: `retrieve-network-data`, `analyze-network`, `troubleshoot-network` (read-only, AI-generated — verify before acting). See CLAUDE.md for arguments and observed behaviour.

---

## Other Operations

### Deployment reports

**Microservice:** `device-management`

| Action | Method | Path | Swagger |
|---|---|---|---|
| Trigger report generation (returns request id) | POST | `/reports/{report_type}/generate` | `device-management#/Reports/reportsReportTypeGeneratePost` |
| Generation status | GET | `/reports/{report_id}` | `device-management#/Reports/reportsReportIdGet` |
| List available reports (deployment / application) | GET | `/reports` | `device-management#/Reports/reportsGet` |
| Download a generated report | GET | `/reports/{report_id}/download_report` | `device-management#/Reports/reportsReportIdDownloadReportGet` |
| Direct CSV (filters `online`, `model`, `software_version`, `never_connected`, `app_report`, `app_uuid`) — **deprecated** | POST | `/reports/devicestatus/download` | `device-management#/Reports/reportsDevicestatusDownloadPost` |

### Offline data model (last known values)

```
GET /device-management/devices/{deviceId}/config
```

**Swagger:** `device-management#/Device Management/devicesDeviceIdConfigGet` — values captured at boot and on value change; dedicated platforms, needs Nokia to configure which objects are kept. USP only.

### Fiber optical metrics

```
GET /devicehub/devices/{deviceId}/optical_interfaces
```

**Swagger:** `device-hub#/Fiber Optical Metrics/getOpticalInterfaces` — USP devices with an optical interface.

### FWA metrics

```
GET /dashboard-bff/devices/{deviceId}/cellular/info
```

**Swagger:** `dashboard-bff#/DeviceCellularInfo` — Nokia FWA gateways/receivers; read from the FastMile Controller when present, else via CGI from the device.

### F-Secure (advanced parental control)

**Microservice:** `station-profiles`, path `/subscribers/{subscriber_id}/…`. Separate license; Nokia BB devices with the F-Secure container.

| Action | Method | Path |
|---|---|---|
| Enable subscription (returns manifest key to push via ACS) | POST | `/secure/subscription` |
| Disable | DELETE | `/secure/subscription` |
| Suspend / resume | PUT | `/secure/subscription` |
| Status | GET | `/secure/subscription/status` |
| Content filtering of a profile | GET / PATCH | `/profiles/{profile_id}` |

### Home Agent processes

**Microservice:** `device-hub`, path `/devices/{deviceId}/processes/{process_name}/…` — Home Agent devices only. Useful processes: `apcloud` (L2 connectivity), `plasmodium` (L1 connectivity).

| Action | Method | Path suffix |
|---|---|---|
| Status | GET | `status` |
| Get / set UCI configuration | GET / PATCH | `configuration` |
| Start / stop / restart | PUT | `start` / `stop` / `restart` |

### Presence (push notifications to the mobile app)

**Microservice:** `home-hub`. Nokia BB, some Home Agent third-party CPEs and USP devices.

| Action | Method | Path |
|---|---|---|
| Get / set network access policy (new devices) | GET / PUT | `/networks/{homeWifiId}/policies` |
| Reset network policy to `allow_and_ignore` | DELETE | `/networks/{homeWifiId}/policies` |
| Get / set station policy (+ schedule: days, start/end in CPE time zone) | GET `/members` / PATCH `/members/{id}` | field `policy` |

Policies: `ask_before` (notify + block; not for stations on Nokia BB), `allow_and_notify`, `allow_and_ignore`. No repeat notification for a reconnect within 5 minutes.

### Console rebranding and "Other applications"

**Microservice:** `dashboard-bff`

```
PUT    /console/ux_resources        # upload light_logo.svg, dark_logo.svg (70×16–140×32 px, transparent) and a .css palette
GET    /plugins                     # "Other applications" cards visible to the caller's role
POST   /plugins                     # name, group, roles, redirect_url
PATCH  /plugins/{plugin_id}
DELETE /plugins/{plugin_id}
```

### Shards (platforms > 2M devices)

**Microservice:** `device-provisioning`

```
GET   /shards                # all shards
POST  /shards                # create (admin, on the primary shard)
GET   /shards/{shard_id}
PATCH /shards/{shard_id}
PATCH /devices/{mac}         # update tenant and shard of a device
```

Planned shard of a device: `device-provisioning#/Provisioning/devicesMacGet`. Connected shard: the device status call (`device-management /devices/{deviceId}/status`).

### Custom metrics (bulk data profiles, USP)

Same Monitors API as custom events (`activity-log#/Monitors/createActivityLogMonitor`, `updateActivityLogMonitor`, `deleteActivityLogMonitor`, `listActivityLogMonitors`). Per profile: manufacturer + models, mode (external HTTPS collector with URL/credentials, or console + Kafka), reporting interval (≥ 1 h), and parameters (short name, reference path, display `TABLE` / `LINE_CHART`). History kept 7 days; max 2 subscriptions × 25 paths. Includes MLD AP / STA metrics on WiFi 7.

### Bulk delete devices from Corteca (Annex B)

1. If the device is online (`GET /device-management/devices/{MAC}/status?timeout=50&refresh=true`), send a rest-usp `SET`: `Device.BulkData.Profile.[Alias==http-usp-stats-periodic-metrics-bulk].Enable=false`, and random `ControllerCode` / `ProvisioningCode` on `Device.LocalAgent.Controller.[Alias==NWCC].`
2. Remove the association: `subscribers` bulk dissociation (CSV), or `home-hub` `DELETE /networks/{homeWifiId}/topology[/{deviceId}]`. Deletion finishes in the background.
3. De-provision: `device-provisioning#/Provisioning/deleteAllCredentials` so the device can't reconnect.

### USP Operations campaigns

**Microservice:** `usp-operations`. Define an operation once, then create scheduler rules (event or schedule based) that use its `operation_id`; results appear as custom columns in the schedule report. Default limit: 2 operations per tenant.

| Action | Method | Path | Swagger |
|---|---|---|---|
| List (optional `?hardware_model=`) | GET | `/operations` | `usp-operations#/Operations/listOperations` |
| Create (returns `{operation_id}`) | POST | `/operations` | `createOperation` |
| Get one | GET | `/operations/{operation_id}` | `getOperation` |
| Update (`verb` and `command_type` can't change → 400) | PUT | `/operations/{operation_id}` | `updateOperation` |
| Delete (also deletes every rule bound to it; idempotent) | DELETE | `/operations/{operation_id}` | `deleteOperation` |

**Body** (`name`, `hardware_model`, `verb` required):

| Field | Description |
|---|---|
| `name`, `description` | Display |
| `hardware_model` | e.g. `BeaconG6` |
| `data_model` | e.g. `urn:broadband-forum-org:tr-181-2-12-0` |
| `verb` | `GET`, `SET`, `OPERATE`, `ADD`, `DELETE` |
| `command_type` | `CMD_SYNC`, `CMD_ASYNC`, `CMD_UNKNOWN` (OPERATE) |
| `path` | Required for SET (container path; `args` is flattened under it) and OPERATE (command, e.g. `Device.IP.Diagnostics.IPPing()`); for GET only when `fields` is empty |
| `fields` | GET only: up to 10 full data-model paths, sent as-is (`*` allowed) |
| `args` | SET: leaf → value map; OPERATE: command input arguments; GET: `{}` |

```json
{ "name": "Read WiFi radios", "hardware_model": "BeaconG6", "verb": "GET",
  "fields": ["Device.WiFi.Radio.*.Channel", "Device.WiFi.Radio.*.OperatingChannelBandwidth"], "args": {} }
```

### Subscriber custom tags

**Microservice:** `subscribers`. Up to 5 tags per tenant; names unique; name, description and value ≤ 64 characters (name starts with a letter, value with a letter or digit). Tags show in the console, deployment reports and performance reports. Optional header `TENANT_ID`.

| Action | Method | Path | Swagger |
|---|---|---|---|
| List tags | GET | `/tags` | `subscribers#/Custom tags/getAllTags` |
| Create tag (`{name, description}`) | POST | `/tags` | `createTag` |
| Get tag | GET | `/tags/{tag_id}` | `getTag` |
| Rename / redescribe | PATCH | `/tags/{tag_id}` | `updateTag` |
| Delete tag | DELETE | `/tags/{tag_id}` | `deleteTag` |

Set a subscriber's values through the association calls (`POST /subscribers`, `PUT /subscribers`, `PATCH /subscribers/{uuid}`) with `"custom_tags": [{"tag_id": "...", "tag_value": "..."}]`; an empty `tag_value` removes it. `GET /subscribers/{uuid}` returns them.

---

*End of API Reference*
