import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireSession, UnauthorizedError } from "@/features/auth/service";
import { attachmentsService } from "@/features/attachments/service";

const idSchema = z.string().uuid();

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  let session;
  try {
    session = await requireSession();
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }

  const { id } = await context.params;
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid file ID" }, { status: 400 });
  }

  const file = await attachmentsService.readAttachmentFile(session.userId, parsed.data);
  if (!file) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const ifNoneMatch = request.headers.get("if-none-match");
  if (ifNoneMatch && ifNoneMatch === file.etag) {
    return new NextResponse(null, {
      status: 304,
      headers: {
        ETag: file.etag,
        "Cache-Control": "private, max-age=31536000, immutable",
      },
    });
  }

  return new NextResponse(new Uint8Array(file.buffer), {
    status: 200,
    headers: {
      "Content-Type": file.mime,
      ETag: file.etag,
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
