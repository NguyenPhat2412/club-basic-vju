export const MAX_SUPPORT_SCREENSHOT_BYTES = 5 * 1024 * 1024;

const ALLOWED_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

export function validateSupportScreenshotFile(file: File): string | null {
  if (!ALLOWED_TYPES.has(file.type)) {
    return "Chỉ hỗ trợ ảnh định dạng PNG, JPG, WEBP hoặc GIF.";
  }
  if (file.size > MAX_SUPPORT_SCREENSHOT_BYTES) {
    return "Ảnh chụp màn hình không được vượt quá 5 MB.";
  }
  return null;
}

export function extractClipboardImageFile(items: DataTransferItemList | null | undefined): File | null {
  if (!items) return null;
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (item.kind === "file" && item.type.startsWith("image/")) {
      const file = item.getAsFile();
      if (file) {
        const ext = file.type.split("/")[1] || "png";
        return new File([file], file.name || `clipboard-${Date.now()}.${ext}`, { type: file.type });
      }
    }
  }
  return null;
}

export function canCaptureDisplayMedia(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices?.getDisplayMedia === "function"
  );
}

export async function captureScreenToFile(): Promise<File | null> {
  if (!canCaptureDisplayMedia()) {
    throw new Error("Trình duyệt hiện tại không hỗ trợ chụp màn hình trực tiếp. Hãy dán ảnh (Ctrl+V) hoặc chọn tệp ảnh.");
  }
  let stream: MediaStream | null = null;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: 1 },
      audio: false,
    });
    const video = document.createElement("video");
    video.srcObject = stream;
    video.muted = true;
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => {
        video.play().then(() => resolve()).catch(reject);
      };
      video.onerror = () => reject(new Error("Không thể khởi tạo khung hình chụp."));
    });
    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Không thể xử lý ảnh chụp màn hình.");
    ctx.drawImage(video, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("Không thể tạo tệp ảnh PNG.");
    return new File([blob], `screenshot-${Date.now()}.png`, { type: "image/png" });
  } catch (err) {
    if (err instanceof DOMException && (err.name === "NotAllowedError" || err.name === "AbortError")) {
      return null;
    }
    throw err;
  } finally {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }
  }
}
