// The API reports errors as JSON; show just the message.
export function apiMessage(body: string) {
  try {
    const { message } = JSON.parse(body) as { message?: string | string[] };
    if (message) return Array.isArray(message) ? message.join(' ') : message;
  } catch {
    // not JSON
  }
  return body;
}
