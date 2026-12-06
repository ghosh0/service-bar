import source from "../service-usage.json";
import { cleanUsage } from "./usage";

export const dataset = cleanUsage(source);
