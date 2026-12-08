import { randomBytes } from "crypto";

// Unique, collision-safe numbers (the old Date.now()+random(1000) could repeat)
export const documentNumber = (prefix) =>
  `${prefix}-${Date.now().toString(36).toUpperCase()}-${randomBytes(3)
    .toString("hex")
    .toUpperCase()}`;
