import { randomBytes } from "node:crypto";
import { expect, it, vi } from "vitest";
import { resendRecovery } from "../src/auth/recovery.ts";

it("uses the configured HTTPS origin and keeps the reset token in the email link fragment", async () => {
  const sender = "repmetrics@example.test";
  const email = "fixture@example.test";
  const token = randomBytes(32).toString("base64url");
  const apiKey = "re_" + randomBytes(32).toString("base64url");
  let requestChecked = false;
  const mock = vi.spyOn(globalThis, "fetch").mockImplementation(async (endpoint, options) => {
    expect(endpoint).toBe("https://api.resend.com/emails");
    const headers = new Headers(options?.headers);
    expect(headers.get("Authorization") === "Bearer " + apiKey).toBe(true);
    const body = JSON.parse(String(options?.body));
    expect(body.from).toBe(sender);
    expect(body.to).toEqual([email]);
    const text = String(body.text);
    const url = new URL(text.match(/https:\/\/[^\s]+/u)?.[0] ?? "");
    expect(url.origin + url.pathname).toBe("https://training.example.test/reset-password");
    expect(url.search).toBe("");
    expect(new URLSearchParams(url.hash.slice(1)).get("token") === token).toBe(true);
    requestChecked = true;
    return new Response(null, { status: 200 });
  });
  try {
    const send = resendRecovery("https://training.example.test", apiKey, sender);
    await send({ email, token });
    expect(requestChecked).toBe(true);
    mock.mockResolvedValueOnce(new Response(null, { status: 422 }));
    await expect(send({ email, token })).rejects.toThrow("Password recovery delivery failed.");
  } finally {
    mock.mockRestore();
  }
});
