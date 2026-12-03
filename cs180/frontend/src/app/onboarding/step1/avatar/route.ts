import { createAuthProvider, createDatabase } from "@/services/providers";
import { AVATAR_SIZE } from "@/utils/avatar";

const MAX_AVATAR_BYTES = 1024 * 1024;
const PNG_HEADER = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");

export async function POST(request: Request) {
  const user = await createAuthProvider().getCurrentUser();
  if (!user) return Response.json({ error: "Please log in first." }, { status: 401 });
  if (request.headers.get("content-type") !== "image/png" || !request.body) {
    return Response.json({ error: "Choose a PNG photo." }, { status: 415 });
  }

  try {
    const reader = request.body.getReader();
    const chunks = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_AVATAR_BYTES) {
        await reader.cancel();
        return Response.json({ error: "That photo is too large." }, { status: 413 });
      }
      chunks.push(value);
    }

    const photo = Buffer.concat(chunks, size);
    if (
      photo.length < 33 ||
      !photo.subarray(0, PNG_HEADER.length).equals(PNG_HEADER) ||
      photo.readUInt32BE(16) !== AVATAR_SIZE ||
      photo.readUInt32BE(20) !== AVATAR_SIZE
    ) {
      return Response.json({ error: "That photo couldn't be read." }, { status: 400 });
    }

    const url = await createDatabase().setAvatar(user.id, photo);
    return Response.json({ viewerId: user.id, url });
  } catch (error) {
    console.error("Avatar upload failed:", error);
    return Response.json({ error: "Couldn't save your photo. Please try again." }, { status: 500 });
  }
}
