import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireSession, UnauthorizedError } from "@/features/auth/service";
import { attachmentsService } from "@/features/attachments/service";

const noteIdSchema = z.string().uuid();

export async function POST(request: NextRequest) {
  let session;
  try {
    session = await requireSession();
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Dữ liệu tải lên không hợp lệ." }, { status: 400 });
  }

  const noteIdRaw = formData.get("noteId");
  const fileRaw = formData.get("file");

  const parsedNoteId = noteIdSchema.safeParse(noteIdRaw);
  if (!parsedNoteId.success) {
    return NextResponse.json({ error: "noteId không hợp lệ." }, { status: 400 });
  }

  if (!(fileRaw instanceof File)) {
    return NextResponse.json({ error: "Thiếu tệp ảnh." }, { status: 400 });
  }

  const result = await attachmentsService.saveUploadedImage(
    session.userId,
    parsedNoteId.data,
    fileRaw,
  );
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({
    id: result.attachment.id,
    url: result.url,
    mime: result.attachment.mime,
    size: result.attachment.size,
    width: result.attachment.width,
    height: result.attachment.height,
  });
}
