// Generates minimal valid PNG icons without any dependencies
const fs = require("fs");
const zlib = require("zlib");

function createPNG(size, filename) {
  const width = size, height = size;
  
  // Build raw RGBA pixel data
  const pixels = Buffer.alloc(width * height * 4);
  
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const border = Math.floor(size * 0.06);
      const inBorder = x < border || x >= width - border || y < border || y >= height - border;
      const cx = width / 2, cy = height / 2;
      const r = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
      const textZone = r < size * 0.3;
      
      if (inBorder || textZone) {
        // Amber: #ffb800
        pixels[i]     = 0xff; // R
        pixels[i + 1] = 0xb8; // G
        pixels[i + 2] = 0x00; // B
        pixels[i + 3] = 0xff; // A
      } else {
        // Dark bg: #080600
        pixels[i]     = 0x08;
        pixels[i + 1] = 0x06;
        pixels[i + 2] = 0x00;
        pixels[i + 3] = 0xff;
      }
    }
  }

  // Build PNG scanlines (filter byte 0 = None before each row)
  const scanlines = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    scanlines[y * (1 + width * 4)] = 0; // filter type None
    pixels.copy(scanlines, y * (1 + width * 4) + 1, y * width * 4, (y + 1) * width * 4);
  }

  const compressed = zlib.deflateSync(scanlines, { level: 9 });

  function chunk(type, data) {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const typeB = Buffer.from(type);
    const crcBuf = Buffer.concat([typeB, data]);
    const crc = crc32(crcBuf);
    const crcOut = Buffer.alloc(4); crcOut.writeUInt32BE(crc >>> 0);
    return Buffer.concat([len, typeB, data, crcOut]);
  }

  function crc32(buf) {
    let crc = 0xFFFFFFFF;
    const table = makeCRCTable();
    for (let i = 0; i < buf.length; i++) crc = (crc >>> 8) ^ table[(crc ^ buf[i]) & 0xFF];
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function makeCRCTable() {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c;
    }
    return t;
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 2;  // color type RGB... wait we need RGBA = 6
  ihdr[9] = 6;  // RGBA
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const png = Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", compressed), chunk("IEND", Buffer.alloc(0))]);
  
  fs.writeFileSync(filename, png);
  console.log(`Created ${filename} (${size}x${size})`);
}

createPNG(192, "icon-192.png");
createPNG(512, "icon-512.png");
