const API_URL = (process.env.API_URL ?? "http://localhost:3000").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function api(path, { method = "GET", json } = {}) {
  const res = await fetch(API_URL + path, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.BOT_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: json === undefined ? undefined : JSON.stringify(json),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error ?? `Erreur API ${res.status}`);
  return data;
}

export const dueReminders = (minutes) => api(`/api/bot/reminders?minutes=${minutes}`);
export const ackReminder = (id) => api(`/api/bot/reminders/${id}`, { method: "POST" });
export const dueNudges = () => api(`/api/bot/nudges`);
export const ackNudge = (id) => api(`/api/bot/nudges/${id}`, { method: "POST" });
export const dueVodMentions = () => api(`/api/bot/vod-mentions`);
export const ackVodMention = (id) => api(`/api/bot/vod-mentions/${id}`, { method: "POST" });
