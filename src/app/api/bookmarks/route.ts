import { NextResponse } from "next/server";
import { requireUser, parseJsonBody } from "@/lib/route";
import { addBookmark, listBookmarks, removeBookmark } from "@/lib/bookmarks";
import { bookmarkSchema } from "@/lib/validation/learning";
import { toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireUser("Log in to see your bookmarks.");
    return NextResponse.json({ data: await listBookmarks(user.id) });
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser("Log in to bookmark.");
    const { itemType, itemId } = await parseJsonBody(request, bookmarkSchema);
    await addBookmark(user.id, itemType, itemId);
    return NextResponse.json({ data: { itemType, itemId, bookmarked: true } }, { status: 201 });
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await requireUser("Log in to manage bookmarks.");
    const { itemType, itemId } = await parseJsonBody(request, bookmarkSchema);
    await removeBookmark(user.id, itemType, itemId);
    return NextResponse.json({ data: { itemType, itemId, bookmarked: false } });
  } catch (e) {
    return toErrorResponse(e);
  }
}
