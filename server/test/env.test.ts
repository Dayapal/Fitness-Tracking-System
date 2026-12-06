import { randomBytes } from "node:crypto";
import { expect, it } from "vitest";
import { readEnvironment } from "../src/env.ts";

it("uses loopback defaults and parses explicitly configured values", () => {
  expect(readEnvironment({})).toMatchObject({ API_HOST: "127.0.0.1", API_PORT: 3001 });
  expect(readEnvironment({ API_PORT: "4200", MONGODB_URI: "" })).toMatchObject({
    API_PORT: 4200,
    MONGODB_URI: "",
  });
});

it("reports invalid field names without their values", () => {
  expect(() => readEnvironment({ API_PORT: "-1", MONGODB_URI: "private-value" })).toThrow(
    /^Invalid environment variables: API_PORT, MONGODB_URI$/,
  );
});
it("requires paired auth settings, MongoDB, and an HTTPS production origin", () => {
  const AUTH_JWT_SECRET = randomBytes(32).toString("base64url");
  const MONGODB_URI = "mongodb://127.0.0.1:37017/repmetrics_test";
  expect(() => readEnvironment({ APP_ORIGIN: "http://127.0.0.1:5178" })).toThrow(
    /AUTH_JWT_SECRET, MONGODB_URI/,
  );
  expect(() =>
    readEnvironment({
      NODE_ENV: "production",
      APP_ORIGIN: "http://127.0.0.1:5178",
      AUTH_JWT_SECRET,
      MONGODB_URI,
    }),
  ).toThrow(/APP_ORIGIN/);
  expect(
    readEnvironment({
      NODE_ENV: "production",
      APP_ORIGIN: "https://repmetrics.example.test",
      AUTH_JWT_SECRET,
      MONGODB_URI,
    }),
  ).toHaveProperty("production", true);
});

it("requires a configured auth origin and both recovery settings together", () => {
  const RECOVERY_FROM_EMAIL = "repmetrics@example.test";
  const RESEND_API_KEY = "re_" + randomBytes(32).toString("base64url");
  expect(() => readEnvironment({ RECOVERY_FROM_EMAIL })).toThrow(/APP_ORIGIN, RESEND_API_KEY/);
  expect(() => readEnvironment({ RESEND_API_KEY })).toThrow(/APP_ORIGIN, RECOVERY_FROM_EMAIL/);
  const configuration = readEnvironment({
    APP_ORIGIN: "http://127.0.0.1:5178",
    AUTH_JWT_SECRET: randomBytes(32).toString("base64url"),
    MONGODB_URI: "mongodb://127.0.0.1:37017/repmetrics_test",
    RECOVERY_FROM_EMAIL,
    RESEND_API_KEY,
  });
  expect(configuration.RECOVERY_FROM_EMAIL).toBe(RECOVERY_FROM_EMAIL);
});

it("accepts only explicit proxy addresses and canonical signing material", () => {
  expect(readEnvironment({}).TRUSTED_PROXY_CIDRS).toEqual([]);
  expect(
    readEnvironment({ TRUSTED_PROXY_CIDRS: "127.0.0.1, 192.0.2.0/24, 2001:db8::/48" })
      .TRUSTED_PROXY_CIDRS,
  ).toEqual(["127.0.0.1", "192.0.2.0/24", "2001:db8::/48"]);
  for (const invalid of ["true", "1", "loopback", "0.0.0.0/0", "::/0", "192.0.2.0/33"])
    expect(() => readEnvironment({ TRUSTED_PROXY_CIDRS: invalid })).toThrow(/TRUSTED_PROXY_CIDRS/);
  const noncanonical = randomBytes(32).toString("base64url").slice(0, -1) + "B";
  expect(() => readEnvironment({ AUTH_JWT_SECRET: noncanonical })).toThrow(/AUTH_JWT_SECRET/);
});
