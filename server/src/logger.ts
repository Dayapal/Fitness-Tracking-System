type LogEvent = Record<string, string | number>;

export interface Logger {
  info(event: LogEvent): void;
  error(event: LogEvent): void;
}

export const logger: Logger = {
  info: (event) =>
    console.info(JSON.stringify({ timestamp: new Date().toISOString(), level: "info", ...event })),
  error: (event) =>
    console.error(
      JSON.stringify({ timestamp: new Date().toISOString(), level: "error", ...event }),
    ),
};
