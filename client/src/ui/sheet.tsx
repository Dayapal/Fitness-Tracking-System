import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ComponentProps } from "react";
import { Button } from "./button.tsx";
import { cn } from "./classes.ts";

export const Sheet = Dialog.Root;
export const SheetTrigger = Dialog.Trigger;
export const SheetTitle = Dialog.Title;
export const SheetDescription = Dialog.Description;
export const SheetClose = Dialog.Close;

export function SheetContent({
  className,
  children,
  ...props
}: ComponentProps<typeof Dialog.Content>) {
  return (
    <Dialog.Portal>
      <Dialog.Overlay data-slot="sheet-overlay" className="fixed inset-0 z-40 bg-black/60" />
      <Dialog.Content
        data-slot="sheet-content"
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-72 max-w-[calc(100%-1rem)] overflow-y-auto border-r border-border bg-surface p-5 text-ink shadow-xl",
          className,
        )}
        {...props}
      >
        {children}
        <Dialog.Close asChild>
          <Button
            className="absolute top-3 right-3"
            aria-label="Close navigation"
            variant="quiet"
            size="icon"
          >
            <X aria-hidden="true" />
          </Button>
        </Dialog.Close>
      </Dialog.Content>
    </Dialog.Portal>
  );
}
