// 零依赖 PNG 解码与像素差异（Chrome 截图为 8bit RGB/RGBA、非隔行）
import zlib from 'node:zlib';

export function decodePNG(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('不是 PNG');
  let pos = 8, w = 0, h = 0, depth = 0, color = 0, interlace = 0;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') {
      w = data.readUInt32BE(0); h = data.readUInt32BE(4);
      depth = data[8]; color = data[9]; interlace = data[12];
    } else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    pos += 12 + len;
  }
  if (depth !== 8 || interlace !== 0 || ![2, 6].includes(color)) {
    throw new Error(`暂不支持的 PNG: depth=${depth} color=${color} interlace=${interlace}`);
  }
  const ch = color === 6 ? 4 : 3;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * ch;
  const out = Buffer.alloc(h * stride);
  let rp = 0;
  for (let y = 0; y < h; y++) {
    const filter = raw[rp++];
    const line = raw.subarray(rp, rp + stride); rp += stride;
    const cur = out.subarray(y * stride, (y + 1) * stride);
    const prev = y > 0 ? out.subarray((y - 1) * stride, y * stride) : null;
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? cur[x - ch] : 0;
      const b = prev ? prev[x] : 0;
      const c = prev && x >= ch ? prev[x - ch] : 0;
      let v = line[x];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c);
      } else if (filter !== 0) throw new Error('未知 PNG filter ' + filter);
      cur[x] = v & 0xff;
    }
  }
  return { width: w, height: h, channels: ch, data: out };
}

// tolerance: 单通道允许的最大差值（抗锯齿/字体渲染噪声）
export function diffPNG(a, b, tolerance = 12) {
  if (a.width !== b.width || a.height !== b.height) {
    return { comparable: false, reason: `尺寸不同 ${a.width}x${a.height} vs ${b.width}x${b.height}` };
  }
  const { width: w, height: h } = a;
  const ca = a.channels, cb = b.channels;
  let diff = 0, sum = 0, minX = w, minY = h, maxX = -1, maxY = -1;
  const rows = new Map();
  for (let y = 0; y < h; y++) {
    let rowDiff = 0;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * ca, j = (y * w + x) * cb;
      const d = Math.max(
        Math.abs(a.data[i] - b.data[j]),
        Math.abs(a.data[i + 1] - b.data[j + 1]),
        Math.abs(a.data[i + 2] - b.data[j + 2]),
      );
      sum += d;
      if (d > tolerance) {
        diff++; rowDiff++;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
    if (rowDiff) rows.set(y, rowDiff);
  }
  const total = w * h;
  return {
    comparable: true, width: w, height: h, tolerance,
    diffPixels: diff, totalPixels: total,
    ratio: Math.round(diff / total * 1e6) / 1e6,
    meanChannelDiff: Math.round(sum / total * 100) / 100,
    bbox: diff ? { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } : null,
    topRows: [...rows.entries()].sort((p, q) => q[1] - p[1]).slice(0, 8),
  };
}
