import "./env.js";
import { validateRuntimeEnv } from "./jwt.js";

// Validate critical runtime configuration before database or external SDK imports initialize
validateRuntimeEnv({ exitOnFailure: true });
