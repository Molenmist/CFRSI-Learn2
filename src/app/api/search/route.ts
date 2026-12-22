import { api } from "@/lib/handler";
import { parseQuery } from "@/lib/route";
import { search } from "@/lib/search/service";
import { searchSchema } from "@/lib/validation/community";

export const dynamic = "force-dynamic";
export const GET = api(async (req) => {
  const q = parseQuery(req.url, searchSchema);
  return search({ ...q, pageSize: 10 });
});
