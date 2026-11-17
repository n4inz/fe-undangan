import axios from "axios";

export async function ensureAqiqahKhitanThumbnail(formId, { signal } = {}) {
  const reference = String(formId ?? "").trim();
  if (!reference) throw new Error("ID form tidak valid.");

  const response = await axios.post(
    `${process.env.NEXT_PUBLIC_API_URL}/generate-thumbnail-ak/${encodeURIComponent(reference)}`,
    undefined,
    { signal }
  );
  const image = response.data?.data?.image;

  if (
    ![200, 201].includes(response.status) ||
    !Number.isSafeInteger(image?.id) ||
    image.id < 1 ||
    typeof image.fileImage !== "string" ||
    !image.fileImage.trim()
  ) {
    throw new Error("Thumbnail belum tersedia. Silakan coba lagi.");
  }

  return image;
}
