import { Component } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { Brand } from "../ui/brand.tsx";
import { Button } from "../ui/button.tsx";
import { Card } from "../ui/card.tsx";

function ErrorPage({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:px-8 sm:py-16">
      <Brand />
      <Card aria-labelledby="error-title" className="mt-8">
        <h1 id="error-title" className="text-2xl font-semibold tracking-tight">
          {title}
        </h1>
        <p className="mt-2 text-sm text-muted">{description}</p>
        <div className="mt-6 flex flex-wrap gap-2">{children}</div>
      </Card>
    </main>
  );
}

export function NotFoundPage() {
  return (
    <ErrorPage title="Page not found" description="Check the address or return to the home page.">
      <Button asChild>
        <Link to="/">Go to home</Link>
      </Button>
    </ErrorPage>
  );
}

export class RouteErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <ErrorPage title="Something went wrong" description="Try opening the page again.">
        <Button onClick={() => this.setState({ failed: false })}>Try again</Button>
        <Button asChild variant="secondary">
          <Link to="/" onClick={() => this.setState({ failed: false })}>
            Go to home
          </Link>
        </Button>
      </ErrorPage>
    );
  }
}
