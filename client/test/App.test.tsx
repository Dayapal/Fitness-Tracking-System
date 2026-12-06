// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "../src/App.tsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("displays independent service statuses and retries from the status screen", async () => {
  const success = () => Response.json({ data: { status: "ok" } });
  const fetch = vi.fn().mockImplementation((path: string) => {
    if (path === "/api/v1/health") return Promise.resolve(success());
    return Promise.resolve(
      Response.json(
        {
          error: {
            code: "SERVICE_UNAVAILABLE",
            message: "The database is unavailable.",
            requestId: "b5562c6b-d976-4929-9e2b-5df4fdc613c8",
          },
        },
        { status: 503 },
      ),
    );
  });
  vi.stubGlobal("fetch", fetch);

  render(<App />);
  expect(screen.getByRole("button", { name: "Check again" })).toBeDisabled();
  expect(await screen.findByText("Operational")).toBeInTheDocument();
  expect(await screen.findByText("Unavailable", { exact: true })).toBeInTheDocument();

  fetch.mockImplementation(() => Promise.resolve(success()));
  fireEvent.click(screen.getByRole("button", { name: "Check again" }));
  expect(await screen.findAllByText("Operational")).toHaveLength(2);
  expect(fetch).toHaveBeenCalledTimes(4);
});

it("does not display malformed or failed responses as operational", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ data: { status: "unknown" } }))
    .mockRejectedValueOnce(new Error("network unavailable"));
  vi.stubGlobal("fetch", fetch);

  render(<App />);
  expect(await screen.findAllByText("Could not reach API")).toHaveLength(2);
  expect(screen.getByRole("button", { name: "Check again" })).toBeEnabled();
});
