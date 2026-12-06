import { dataset } from "@/domain/dataset";
import Dashboard from "./dashboard";

export default function Page() {
  return <Dashboard dataset={dataset} />;
}
