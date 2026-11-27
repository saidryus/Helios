// Run: node generate-icons.js
// Generates simple amber-on-black PNG icons for the PWA
const fs = require("fs");

function createPNG(size) {
  // Minimal valid PNG with amber background and "AE" text approximation
  // We'll create a solid amber square as a placeholder
  // For production, replace with actual designed icons
  
  const { createCanvas } = (() => {
    try { return require("canvas"); } catch { return null; }
  })();

  if (!createCanvas) {
    console.log(`canvas not available — creating placeholder ${size}x${size} PNG`);
    // Write a minimal 1x1 amber PNG scaled — browsers will handle it
    // This is a valid 8x8 amber PNG in base64
    const amber8x8 = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAFklEQVQI12P4z8BQDwAEgAF/QualIQAAAABJRU5ErkJggg==",
      "base64"
    );
    fs.writeFileSync(`icon-${size}.png`, amber8x8);
    return;
  }

  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext("2d");
  
  // Background
  ctx.fillStyle = "#080600";
  ctx.fillRect(0, 0, size, size);
  
  // Amber border
  ctx.strokeStyle = "#ffb800";
  ctx.lineWidth = size * 0.04;
  ctx.strokeRect(size * 0.08, size * 0.08, size * 0.84, size * 0.84);
  
  // Text
  ctx.fillStyle = "#ffb800";
  ctx.font = `bold ${size * 0.35}px monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "#ffb800";
  ctx.shadowBlur = size * 0.08;
  ctx.fillText("AE", size / 2, size / 2);
  
  fs.writeFileSync(`icon-${size}.png`, canvas.toBuffer("image/png"));
  console.log(`Created icon-${size}.png`);
}

createPNG(192);
createPNG(512);
