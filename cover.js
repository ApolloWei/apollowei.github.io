async function captureCover(file) {
  const clip = document.createElement("video");
  clip.muted = clip.playsInline = true;
  clip.preload = "auto";
  const url = URL.createObjectURL(file);
  let timeout;
  try {
    await new Promise((resolve, reject) => {
      timeout = setTimeout(() => reject(Error("生成视频封面超时")), 30000);
      clip.onloadeddata = resolve;
      clip.onerror = () => reject(Error("无法读取视频第一帧"));
      clip.src = url;
    });
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1200 / Math.max(clip.videoWidth, clip.videoHeight));
    canvas.width = Math.max(1, Math.round(clip.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(clip.videoHeight * scale));
    canvas.getContext("2d").drawImage(clip, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) => canvas.toBlob(
      blob => blob ? resolve(blob) : reject(Error("生成封面失败")), "image/webp", 0.78));
  } finally {
    clearTimeout(timeout);
    clip.onloadeddata = clip.onerror = null;
    clip.removeAttribute("src");
    clip.load();
    URL.revokeObjectURL(url);
  }
}
