import { dataset } from "@/domain/dataset";

export function GET() {
  return Response.json(dataset);
}
