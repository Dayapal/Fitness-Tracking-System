// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import type { ExerciseDto } from "@repmetrics/shared";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ExerciseMediaGallery } from "../src/learning/media.tsx";
import { ExerciseVideoPlayer } from "../src/learning/video.tsx";

afterEach(cleanup);

const pushUp: ExerciseDto = {
  id: "507f1f77bcf86cd799439011",
  isCustom: false,
  name: "Push-up",
  primaryMuscle: "chest",
  secondaryMuscles: ["triceps", "shoulders", "core"],
  equipment: ["none"],
  category: "compound",
  difficulty: "beginner",
  measurementType: "bodyweight",
  instructions: ["Place hands slightly outside shoulder width.", "Lower and press back up."],
};

it("renders an honest visual guide placeholder when no verified images exist", () => {
  render(<ExerciseMediaGallery entry={pushUp} />);
  expect(screen.getByRole("img", { name: "Push-up visual guide placeholder" })).toBeVisible();
  expect(screen.getByText(/Licensed demonstration photography will appear here/i)).toBeVisible();
});

it("displays stage tabs, attribution, and an error fallback for verified images", () => {
  render(
    <ExerciseMediaGallery
      entry={{
        ...pushUp,
        media: [
          {
            type: "image",
            stage: "setup",
            url: "https://upload.wikimedia.org/wikipedia/commons/setup.png",
            alt: "Starting plank position",
            sourceUrl: "https://commons.wikimedia.org/wiki/File:Setup.png",
            attribution: "Author A",
            license: "CC BY-SA 4.0",
            verified: true,
          },
          {
            type: "image",
            stage: "execution",
            url: "https://upload.wikimedia.org/wikipedia/commons/exec.png",
            alt: "Bottom push-up position",
            sourceUrl: "https://commons.wikimedia.org/wiki/File:Exec.png",
            attribution: "Author B",
            license: "CC0",
            verified: true,
          },
        ],
      }}
    />,
  );
  const img = screen.getByRole("img", { name: "Starting plank position" });
  expect(img).toHaveAttribute("loading", "lazy");
  expect(screen.getByText(/Author A \(CC BY-SA 4.0\)/)).toBeVisible();

  fireEvent.click(screen.getByRole("tab", { name: "2. Execution" }));
  const execImg = screen.getByRole("img", { name: "Bottom push-up position" });
  fireEvent.error(execImg);
  expect(screen.getByText("Image could not be loaded")).toBeVisible();
});

it("uses a click-to-load privacy-enhanced YouTube facade and renders a fallback when empty", () => {
  const { rerender } = render(<ExerciseVideoPlayer videos={undefined} exerciseName="Push-up" />);
  expect(screen.getByText("No embedded video yet")).toBeVisible();

  rerender(
    <ExerciseVideoPlayer
      exerciseName="Push-up"
      videos={[
        {
          title: "Push-up Form Guide",
          channelName: "Form Channel",
          provider: "youtube",
          videoId: "dQw4w9WgXcQ",
          sourceUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
          durationSeconds: 95,
          verified: true,
        },
      ]}
    />,
  );
  expect(screen.queryByTitle("Push-up Form Guide")).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: /Play demonstration video: Push-up Form Guide/i }),
  );
  const iframe = screen.getByTitle("Push-up Form Guide");
  expect(iframe).toHaveAttribute(
    "src",
    "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&autoplay=1",
  );
});
