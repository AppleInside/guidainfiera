import mqtt, { type MqttClient } from "mqtt";
import { analyticsDailyTable, db, mqttConfigTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { decryptConfig } from "./secure-config";
import { logger } from "./logger";

type Config = { url: string; username: string; password: string; topic: string };
let client: MqttClient | null = null;
let activeConfig: Config | null = null;
let connected = false;
let snapshotting = false;
let queuedUpdates: object[] = [];
let initStarted = false;

/** Su Vercel non c'è un processo sempre acceso: il client si collega alla prima richiesta di ogni istanza. */
export function ensureMqtt(): void {
  if (initStarted) return;
  initStarted = true;
  void reconnectMqtt().catch(() => logger.warn("MQTT initialization failed"));
}

const publishMessage = (target: MqttClient, topic: string, payload: object) =>
  new Promise<void>((resolve, reject) => {
    target.publish(topic, JSON.stringify(payload), { qos: 1 }, (error) => {
      if (error) reject(error);
      else resolve();
    });
  });

async function publishSnapshot(target: MqttClient, config: Config): Promise<void> {
  const rows = await db.select().from(analyticsDailyTable);
  const generatedAt = new Date().toISOString();
  const chunkSize = 100;
  const totalChunks = Math.max(1, Math.ceil(rows.length / chunkSize));

  for (let index = 0; index < totalChunks; index += 1) {
    if (client !== target || !connected) return;
    const chunk = rows.slice(index * chunkSize, (index + 1) * chunkSize);
    await publishMessage(target, config.topic, {
      type: "aggregate_snapshot",
      generatedAt,
      chunk: index + 1,
      totalChunks,
      rows: chunk,
    });
  }

  if (client !== target || !connected) return;
  snapshotting = false;
  const updates = queuedUpdates;
  queuedUpdates = [];
  for (const update of updates) {
    if (client !== target || !connected) return;
    await publishMessage(target, config.topic, { type: "aggregate_update", ...update });
  }
}

export function mqttStatus(configured: boolean, enabled: boolean) {
  return { configured, enabled, connected };
}

export async function reconnectMqtt(): Promise<void> {
  initStarted = true;
  if (client) client.end(true);
  client = null;
  activeConfig = null;
  connected = false;
  snapshotting = false;
  queuedUpdates = [];
  const [row] = await db.select().from(mqttConfigTable).where(eq(mqttConfigTable.id, 1));
  if (!row?.enabled) return;
  const config = decryptConfig<Config>(row.encryptedConfig);
  activeConfig = config;
  const nextClient = mqtt.connect(config.url, {
    username: config.username || undefined,
    password: config.password || undefined,
    reconnectPeriod: 5000,
    connectTimeout: 10000,
  });
  client = nextClient;
  nextClient.on("connect", () => {
    if (client !== nextClient || !activeConfig) return;
    connected = true;
    snapshotting = true;
    queuedUpdates = [];
    void publishSnapshot(nextClient, config).catch(() => {
      logger.warn("MQTT aggregate snapshot failed");
      if (client === nextClient) {
        snapshotting = false;
        const updates = queuedUpdates;
        queuedUpdates = [];
        for (const update of updates) {
          void publishMessage(nextClient, config.topic, { type: "aggregate_update", ...update }).catch(() => {
            logger.warn("MQTT aggregate update failed");
          });
        }
      }
    });
  });
  nextClient.on("close", () => {
    if (client === nextClient) {
      connected = false;
      snapshotting = false;
      queuedUpdates = [];
    }
  });
  nextClient.on("error", () => {
    if (client === nextClient) connected = false;
  });
}

export function publishEvent(payload: object): void {
  ensureMqtt();
  if (!client || !activeConfig || !connected) return;
  if (snapshotting) {
    queuedUpdates.push(payload);
    return;
  }
  void publishMessage(client, activeConfig.topic, { type: "aggregate_update", ...payload }).catch(() => {
    logger.warn("MQTT aggregate update failed");
  });
}