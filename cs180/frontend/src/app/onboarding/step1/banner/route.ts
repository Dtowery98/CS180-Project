import { createAuthProvider, createDatabase } from "@/services/providers";
import { BANNER_HEIGHT, BANNER_WIDTH } from "@/utils/avatar";

const MAX_BANNER_BYTES = 2 * 1024 * 1024; //max banner size
const PNG_HEADER = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");

export async function POST(request: Request) {
  const user = await createAuthProvider().getCurrentUser();
  if (!user) return Response.json({ error: "Please log in first." }, { status: 401 });
  if (request.headers.get("content-type") !== "image/png" || !request.body) {
    return Response.json({ error: "Choose a PNG banner." }, { status: 415 });
  }

  try {
    // Reads the upload stopping early if it's too big
    const reader = request.body.getReader();
    const chunks = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BANNER_BYTES) {
        await reader.cancel();
        return Response.json({ error: "That banner is too large." }, { status: 413 });
      }
      chunks.push(value);
    }

    // Must be a real PNG of exactly 900x300 
    const banner = Buffer.concat(chunks, size);
    if (
      banner.length < 33 ||
      !banner.subarray(0, PNG_HEADER.length).equals(PNG_HEADER) ||
      banner.readUInt32BE(16) !== BANNER_WIDTH ||
      banner.readUInt32BE(20) !== BANNER_HEIGHT
    ) {
      return Response.json({ error: "That banner couldn't be read." }, { status: 400 });
    }

    const url = await createDatabase().setBanner(user.id, banner);
    return Response.json({ viewerId: user.id, url });
  } catch (error) {
    console.error("Banner upload failed:", error);
    return Response.json({ error: "Couldn't save your banner. Please try again." }, { status: 500 });
  }
}
