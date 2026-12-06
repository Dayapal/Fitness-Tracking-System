import { ArrowDown, ArrowUpRight, Globe, Moon, Ruler } from "lucide-react";
import { Link } from "react-router";
import training from "../assets/training.webp";
import { Brand } from "../ui/brand.tsx";
import { Button } from "../ui/button.tsx";
import { ThemeMenu } from "../ui/theme.tsx";

const settings = [
  {
    Icon: Ruler,
    title: "Your weight units",
    description: "Choose kilograms or pounds to match the equipment you train with.",
  },
  {
    Icon: Globe,
    title: "Days in your timezone",
    description: "Use your local time so training dates line up with your schedule.",
  },
  {
    Icon: Moon,
    title: "Your preferred appearance",
    description: "Choose a light or dark workspace, or follow your device setting.",
  },
];

export function LandingPage() {
  return (
    <div className="min-h-dvh bg-page">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2 sm:px-8 lg:px-12">
          <Brand />
          <nav aria-label="Main" className="flex items-center gap-1 sm:gap-3">
            <a
              className="hidden rounded-sm px-2 py-3 text-sm font-medium text-muted hover:text-ink sm:inline-block"
              href="#training-setup"
            >
              Training setup
            </a>
            <Button asChild variant="quiet" className="px-2 sm:px-4">
              <Link to="/login">Sign in</Link>
            </Button>
            <ThemeMenu />
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pt-5 sm:px-8 sm:pt-8 lg:px-12">
        <section
          className="overflow-hidden rounded-xl bg-[#141615] text-[#fafaf8] lg:grid lg:min-h-[32rem] lg:grid-cols-[0.93fr_1.07fr]"
          aria-labelledby="hero-title"
        >
          <div className="relative z-10 flex flex-col justify-center px-6 py-11 sm:px-10 sm:py-16 lg:px-13">
            <p className="flex items-center gap-2 text-[0.69rem] font-semibold tracking-[0.16em] text-[#b9cc9d] uppercase">
              <span className="block h-px w-5 bg-[#a3e635]" /> Personal strength training
            </p>
            <h1
              id="hero-title"
              className="mt-5 max-w-xl text-[clamp(2.55rem,6vw,4.65rem)] leading-[0.99] font-semibold tracking-[-0.065em]"
            >
              Make progress <span className="text-[#a3e635]">visible.</span>
            </h1>
            <p className="mt-5 max-w-sm text-base leading-relaxed text-[#c2c5bd]">
              A home for your strength training. Start with a workspace set up around how and when
              you train.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Button
                asChild
                size="large"
                className="bg-[#a3e635] text-[#111113] focus-visible:outline-[#a3e635]"
              >
                <Link to="/register">
                  Create account <ArrowUpRight aria-hidden="true" />
                </Link>
              </Button>
              <a
                href="#training-setup"
                className="flex min-h-11 items-center gap-1.5 rounded-sm text-sm font-medium text-[#e0e3d8] hover:underline focus-visible:outline-[#a3e635]"
              >
                Explore setup <ArrowDown className="size-4" aria-hidden="true" />
              </a>
            </div>
          </div>
          <div className="relative aspect-[3/2] overflow-hidden lg:aspect-auto lg:min-h-full">
            <img
              src={training}
              alt="A strength athlete setting up for a barbell deadlift"
              width={1536}
              height={1024}
              fetchPriority="high"
              className="absolute inset-0 h-full w-full object-cover object-[59%_center]"
            />
          </div>
        </section>

        <section
          id="training-setup"
          className="scroll-mt-6 py-12 sm:py-16"
          aria-labelledby="setup-title"
        >
          <h2 id="setup-title" className="text-2xl font-semibold tracking-tight sm:text-3xl">
            A workspace that fits your training
          </h2>
          <div className="mt-5 grid border-y border-border sm:grid-cols-3 sm:divide-x sm:divide-border">
            {settings.map(({ Icon, title, description }) => (
              <article
                key={title}
                className="flex gap-4 border-b border-border py-5 last:border-0 sm:block sm:border-0 sm:px-6 sm:py-6 sm:first:pl-0"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-md bg-selected text-accent">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div className="sm:mt-4">
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-1 max-w-xs text-sm leading-relaxed text-muted">{description}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-surface">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-3 px-4 py-2 sm:px-8 lg:px-12">
          <Brand />
          <Link
            className="rounded-sm py-3 text-sm text-muted underline-offset-4 hover:underline"
            to="/status"
          >
            System status
          </Link>
        </div>
      </footer>
    </div>
  );
}
