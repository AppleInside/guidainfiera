import { eq } from 'drizzle-orm';
import { db, mqttConfigTable } from '@workspace/db';
import { GetMqttConfigResponse, UpdateMqttConfigBody, UpdateMqttConfigResponse } from '@workspace/api-zod';
import { encryptConfig } from '@/server/lib/secure-config';
import { mqttStatus, reconnectMqtt } from '@/server/lib/mqtt';
import { json, readJson, requireAdmin, requireSameOrigin } from '@/server/lib/http';

export const dynamic = 'force-dynamic';

const safeUrl = (value: string) => {
  try {
    const parsed = new URL(value);
    return (
      (parsed.protocol === 'mqtts:' || parsed.protocol === 'wss:')
      && Boolean(parsed.hostname)
      && !parsed.username
      && !parsed.password
      && !parsed.search
      && !parsed.hash
    );
  } catch {
    return false;
  }
};
const safeTopic = (value: string) => /^[A-Za-z0-9._/-]{1,200}$/.test(value);

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  const [row] = await db.select().from(mqttConfigTable).where(eq(mqttConfigTable.id, 1));
  return json(GetMqttConfigResponse.parse(mqttStatus(Boolean(row), row?.enabled ?? false)), 200, { 'Cache-Control': 'private, no-store' });
}

export async function PUT(req: Request) {
  const denied = (await requireAdmin()) ?? requireSameOrigin(req);
  if (denied) return denied;
  const read = await readJson(req);
  if (!read.ok) return read.res;
  const parsed = UpdateMqttConfigBody.safeParse(read.body);
  if (!parsed.success || !safeUrl(parsed.data.url) || !safeTopic(parsed.data.topic)) {
    return json({ error: 'Invalid MQTT configuration' }, 400);
  }
  const data = parsed.data;
  const encryptedConfig = encryptConfig({ url: data.url, username: data.username, password: data.password, topic: data.topic });
  await db.insert(mqttConfigTable).values({ id: 1, encryptedConfig, enabled: data.enabled ?? true })
    .onConflictDoUpdate({ target: mqttConfigTable.id, set: { encryptedConfig, enabled: data.enabled ?? true, updatedAt: new Date() } });
  await reconnectMqtt();
  return json(UpdateMqttConfigResponse.parse(mqttStatus(true, data.enabled ?? true)));
}
