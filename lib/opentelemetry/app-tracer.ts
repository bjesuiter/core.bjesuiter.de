import { trace } from "@opentelemetry/api";
export const appTracer = trace.getTracer("coresvc");
