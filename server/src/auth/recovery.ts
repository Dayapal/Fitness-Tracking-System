export type RecoveryDelivery = (request: { email: string; token: string }) => Promise<void>;

export function resendRecovery(origin: string, apiKey: string, sender: string): RecoveryDelivery {
  return async ({ email, token }) => {
    const link = new URL("/reset-password", origin);
    link.hash = new URLSearchParams({ token }).toString();
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: sender,
        to: [email],
        subject: "Reset your RepMetrics password",
        text: `Open this link within 30 minutes to reset your password:\n\n${link}\n\nIf you did not request a reset, you can ignore this email.`,
      }),
      redirect: "error",
      signal: AbortSignal.timeout(5_000),
    });
    await response.body?.cancel();
    if (!response.ok) throw new Error("Password recovery delivery failed.");
  };
}
