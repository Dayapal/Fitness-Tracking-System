import { config } from "zod";

// Load this before creating schemas to avoid probing dynamic code generation under CSP.
config({ jitless: true });
