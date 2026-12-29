// Prepares uploads in the browser: resizes photos, grabs a poster frame from videos.
export interface PreparedMedia {
  file: Blob; thumb: Blob | null; type: 'image' | 'video'; width: number; height: number; color: string;
}
export const MAX_BYTES = 50 * 1024 * 1024;
const VIDEO = ['video/mp4', 'video/webm', 'video/quicktime'];
export const ACCEPT = ['image/*', ...VIDEO].join(',');

type Source = ImageBitmap | HTMLVideoElement;

function draw(source: Source, sw: number, sh: number, width: number, height: number, crop = false) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser can’t process images.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  if (crop) {
    const side = Math.min(sw, sh);
    ctx.drawImage(source, (sw - side) / 2, (sh - side) / 2, side, side, 0, 0, width, height);
  } else ctx.drawImage(source, 0, 0, width, height);
  return canvas;
}

async function encode(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  const make = (type: string) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, quality));
  const webp = await make('image/webp');
  // Safari ignores the webp request and hands back a PNG, so use JPEG there.
  const blob = webp?.type === 'image/webp' ? webp : await make('image/jpeg');
  if (!blob) throw new Error('This browser couldn’t process that file.');
  return blob;
}

function fit(w: number, h: number, maxW: number, maxH: number) {
  const scale = Math.min(1, maxW / w, maxH / h);
  return [Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale))] as const;
}

function averageColor(source: Source, sw: number, sh: number) {
  const canvas = draw(source, sw, sh, 8, 8);
  const data = canvas.getContext('2d')!.getImageData(0, 0, 8, 8).data;
  const sum = [0, 0, 0];
  for (let i = 0; i < data.length; i += 4) for (let c = 0; c < 3; c++) sum[c] += data[i + c];
  return '#' + sum.map((v) => Math.round(v / (data.length / 4)).toString(16).padStart(2, '0')).join('');
}

async function decode(file: Blob) {
  try { return await createImageBitmap(file); } catch {
    throw new Error('This browser can’t open that image. Try a JPEG, PNG or WebP file.');
  }
}

async function prepareImage(file: File): Promise<PreparedMedia> {
  const bitmap = await decode(file);
  const { width: w, height: h } = bitmap;
  const [tw, th] = fit(w, h, 560, 1400);
  const thumb = await encode(draw(bitmap, w, h, tw, th), 0.8);
  const color = averageColor(bitmap, w, h);
  if (file.type === 'image/gif') {
    bitmap.close();
    return { file, thumb, type: 'image', width: w, height: h, color };
  }
  const [fw, fh] = fit(w, h, 1800, 3200);
  const full = await encode(draw(bitmap, w, h, fw, fh), 0.88);
  bitmap.close();
  return { file: full, thumb, type: 'image', width: fw, height: fh, color };
}

function waitFor(video: HTMLVideoElement, event: string, ms: number) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    video.addEventListener(event, () => { clearTimeout(timer); resolve(); }, { once: true });
    video.addEventListener('error', () => { clearTimeout(timer); reject(new Error('unreadable')); }, { once: true });
  });
}

async function prepareVideo(file: File): Promise<PreparedMedia> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  try {
    const ready = waitFor(video, 'loadeddata', 20000);
    video.src = url;
    video.load();
    try { await ready; } catch { throw new Error('This browser can’t play that video. Try an MP4 file.'); }
    const { videoWidth: w, videoHeight: h } = video;
    if (!w || !h) throw new Error('That file has no picture in it. Choose a video with images.');
    try {
      const seeked = waitFor(video, 'seeked', 5000);
      video.currentTime = Math.min(0.5, (video.duration || 1) / 4);
      await seeked;
    } catch { /* the first frame will do */ }
    const [tw, th] = fit(w, h, 560, 1400);
    return {
      file, thumb: await encode(draw(video, w, h, tw, th), 0.8), type: 'video', width: w, height: h, color: averageColor(video, w, h),
    };
  } finally {
    video.removeAttribute('src');
    URL.revokeObjectURL(url);
  }
}

export async function prepareMedia(file: File): Promise<PreparedMedia> {
  if (file.type.startsWith('video/')) {
    if (!VIDEO.includes(file.type)) throw new Error('Videos need to be MP4, WebM or MOV.');
    if (file.size > MAX_BYTES) throw new Error('That video is over 50 MB. Trim or compress it and try again.');
    return prepareVideo(file);
  }
  if (file.type.startsWith('image/')) {
    if (file.type === 'image/gif' && file.size > MAX_BYTES) throw new Error('That GIF is over 50 MB. Choose a smaller one.');
    return prepareImage(file);
  }
  throw new Error('Choose an image or a video.');
}

export async function prepareAvatar(file: File) {
  const bitmap = await decode(file);
  const blob = await encode(draw(bitmap, bitmap.width, bitmap.height, 320, 320, true), 0.85);
  bitmap.close();
  return blob;
}
