/**
 * Minimal, dependency-free QR Code encoder — byte mode, ECC level M.
 *
 * Written because a UPI pay page needs a QR that renders offline (no CDN, no npm
 * dependency, no external image API). Supports versions 1–12, which covers any
 * realistic `upi://pay?...` string with room to spare.
 *
 * Verified against a reference encoder (python-qrcode) module-for-module — see
 * `scripts/verify-qr.mjs`.
 */

// Per version: [totalCodewords, dataCodewords] split into blocks, ECC level M.
const BLOCKS_M = {
  1: [[26, 16]],
  2: [[44, 28]],
  3: [[70, 44]],
  4: [[50, 32], [50, 32]],
  5: [[67, 43], [67, 43]],
  6: [[43, 27], [43, 27], [43, 27], [43, 27]],
  7: [[49, 31], [49, 31], [49, 31], [49, 31]],
  8: [[60, 38], [60, 38], [61, 39], [61, 39]],
  9: [[58, 36], [58, 36], [58, 36], [59, 37], [59, 37]],
  10: [[69, 43], [69, 43], [69, 43], [69, 43], [70, 44]],
  11: [[80, 50], [80, 50], [80, 50], [80, 50], [81, 51]],
  12: [[58, 36], [58, 36], [58, 36], [58, 36], [59, 37], [59, 37], [59, 37], [59, 37]],
};

const ALIGNMENT = {
  1: [],
  2: [6, 18],
  3: [6, 22],
  4: [6, 26],
  5: [6, 30],
  6: [6, 34],
  7: [6, 22, 38],
  8: [6, 24, 42],
  9: [6, 26, 46],
  10: [6, 28, 50],
  11: [6, 30, 54],
  12: [6, 32, 58],
};

const MAX_VERSION = 12;

// ---------- GF(256) ----------
const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
(function initTables() {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) EXP[i] = EXP[i - 255];
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return EXP[LOG[a] + LOG[b]];
}

function generatorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i += 1) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], EXP[i]);
    }
    poly = next;
  }
  return poly;
}

function reedSolomon(data, ecLen) {
  const gen = generatorPoly(ecLen);
  const remainder = new Array(ecLen).fill(0);
  for (const byte of data) {
    const factor = byte ^ remainder[0];
    remainder.shift();
    remainder.push(0);
    for (let i = 0; i < ecLen; i += 1) remainder[i] ^= gfMul(gen[i + 1], factor);
  }
  return remainder;
}

// ---------- data encoding ----------
function utf8Bytes(text) {
  return [...new TextEncoder().encode(text)];
}

function dataCapacity(version) {
  return BLOCKS_M[version].reduce((sum, [, data]) => sum + data, 0);
}

function pickVersion(byteLength) {
  for (let version = 1; version <= MAX_VERSION; version += 1) {
    const countBits = version < 10 ? 8 : 16;
    const needed = Math.ceil((4 + countBits + byteLength * 8) / 8);
    if (needed <= dataCapacity(version)) return version;
  }
  throw new Error(`QR: payload too long (${byteLength} bytes)`);
}

function encodeCodewords(text, version) {
  const bytes = utf8Bytes(text);
  const capacity = dataCapacity(version);
  const bits = [];
  const push = (value, length) => {
    for (let i = length - 1; i >= 0; i -= 1) bits.push((value >> i) & 1);
  };

  push(0b0100, 4); // byte mode
  push(bytes.length, version < 10 ? 8 : 16);
  for (const byte of bytes) push(byte, 8);

  const capacityBits = capacity * 8;
  push(0, Math.min(4, capacityBits - bits.length)); // terminator
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j += 1) byte = (byte << 1) | bits[i + j];
    codewords.push(byte);
  }
  const pads = [0xec, 0x11];
  let padIndex = 0;
  while (codewords.length < capacity) {
    codewords.push(pads[padIndex % 2]);
    padIndex += 1;
  }
  return codewords;
}

function interleave(codewords, version) {
  const spec = BLOCKS_M[version];
  const blocks = [];
  let offset = 0;
  for (const [total, dataLen] of spec) {
    const data = codewords.slice(offset, offset + dataLen);
    offset += dataLen;
    blocks.push({ data, ec: reedSolomon(data, total - dataLen) });
  }

  const out = [];
  const maxData = Math.max(...blocks.map((block) => block.data.length));
  for (let i = 0; i < maxData; i += 1) {
    for (const block of blocks) if (i < block.data.length) out.push(block.data[i]);
  }
  const ecLen = blocks[0].ec.length;
  for (let i = 0; i < ecLen; i += 1) {
    for (const block of blocks) out.push(block.ec[i]);
  }
  return out;
}

// ---------- matrix ----------
const MASKS = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

function formatBits(mask) {
  const data = (0b00 << 3) | mask; // ECC level M = 00
  let rem = data;
  for (let i = 0; i < 10; i += 1) rem = (rem << 1) ^ ((rem >> 9) * 0x537);
  return ((data << 10) | rem) ^ 0x5412;
}

function versionBits(version) {
  let rem = version;
  for (let i = 0; i < 12; i += 1) rem = (rem << 1) ^ ((rem >> 11) * 0x1f25);
  return (version << 12) | rem;
}

function buildMatrix(version, codewords, mask) {
  const size = 17 + version * 4;
  const modules = Array.from({ length: size }, () => new Array(size).fill(0));
  const isFn = Array.from({ length: size }, () => new Array(size).fill(false));

  const setFn = (row, col, dark) => {
    if (row < 0 || col < 0 || row >= size || col >= size) return;
    modules[row][col] = dark ? 1 : 0;
    isFn[row][col] = true;
  };

  // finder patterns (+ separators as light modules)
  const finderOrigins = [
    [0, 0],
    [0, size - 7],
    [size - 7, 0],
  ];
  for (const [r0, c0] of finderOrigins) {
    for (let r = -1; r <= 7; r += 1) {
      for (let c = -1; c <= 7; c += 1) {
        const inRing = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const dark =
          inRing && ((r === 0 || r === 6 || c === 0 || c === 6) || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        setFn(r0 + r, c0 + c, dark);
      }
    }
  }

  // timing patterns
  for (let i = 8; i < size - 8; i += 1) {
    setFn(6, i, i % 2 === 0);
    setFn(i, 6, i % 2 === 0);
  }

  // alignment patterns
  for (const row of ALIGNMENT[version]) {
    for (const col of ALIGNMENT[version]) {
      const nearFinder =
        (row === 6 && col === 6) || (row === 6 && col === size - 7) || (row === size - 7 && col === 6);
      if (nearFinder) continue;
      for (let r = -2; r <= 2; r += 1) {
        for (let c = -2; c <= 2; c += 1) {
          setFn(row + r, col + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
        }
      }
    }
  }

  // reserve the format-info strips (values written after masking)
  for (let i = 0; i <= 8; i += 1) {
    if (i === 6) continue; // column/row 6 is the timing pattern, not format info
    setFn(8, i, false);
    setFn(i, 8, false);
  }
  for (let i = 0; i < 8; i += 1) {
    setFn(8, size - 1 - i, false);
    setFn(size - 1 - i, 8, false);
  }
  setFn(size - 8, 8, true); // dark module

  // version info for v7+
  if (version >= 7) {
    const bits = versionBits(version);
    for (let i = 0; i < 18; i += 1) {
      const bit = (bits >> i) & 1;
      setFn(Math.floor(i / 3), size - 11 + (i % 3), bit);
      setFn(size - 11 + (i % 3), Math.floor(i / 3), bit);
    }
  }

  // data placement (zigzag, two columns at a time, skipping column 6)
  let bitIndex = 0;
  const totalBits = codewords.length * 8;
  const nextBit = () => {
    if (bitIndex >= totalBits) return 0;
    const byte = codewords[bitIndex >> 3];
    const bit = (byte >> (7 - (bitIndex % 8))) & 1;
    bitIndex += 1;
    return bit;
  };

  let upward = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col -= 1;
    for (let i = 0; i < size; i += 1) {
      const row = upward ? size - 1 - i : i;
      for (let c = 0; c < 2; c += 1) {
        const target = col - c;
        if (isFn[row][target]) continue;
        modules[row][target] = nextBit();
      }
    }
    upward = !upward;
  }

  // mask everything that is not a function module
  const maskFn = MASKS[mask];
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      if (!isFn[row][col] && maskFn(row, col)) modules[row][col] ^= 1;
    }
  }

  applyFormatInfo(modules, size, mask);
  return modules;
}

function applyFormatInfo(modules, size, mask) {
  const bits = formatBits(mask);
  for (let i = 0; i < 15; i += 1) {
    const bit = (bits >> i) & 1;
    // vertical strip beside the top-left finder
    if (i < 6) modules[i][8] = bit;
    else if (i < 8) modules[i + 1][8] = bit;
    else modules[size - 15 + i][8] = bit;

    // horizontal strip: bottom-left half, then top-right half
    if (i < 8) modules[8][size - i - 1] = bit;
    else if (i < 9) modules[8][15 - i - 1 + 1] = bit;
    else modules[8][15 - i - 1] = bit;
  }
  modules[size - 8][8] = 1; // dark module is always on
}

function penaltyScore(matrix) {
  const size = matrix.length;
  let score = 0;

  // rule 1: runs of five or more
  const runScore = (line) => {
    let total = 0;
    let run = 1;
    for (let i = 1; i < line.length; i += 1) {
      if (line[i] === line[i - 1]) {
        run += 1;
      } else {
        if (run >= 5) total += 3 + (run - 5);
        run = 1;
      }
    }
    if (run >= 5) total += 3 + (run - 5);
    return total;
  };

  for (let i = 0; i < size; i += 1) {
    score += runScore(matrix[i]);
    score += runScore(matrix.map((row) => row[i]));
  }

  // rule 2: 2x2 blocks
  for (let row = 0; row < size - 1; row += 1) {
    for (let col = 0; col < size - 1; col += 1) {
      const value = matrix[row][col];
      if (
        value === matrix[row][col + 1] &&
        value === matrix[row + 1][col] &&
        value === matrix[row + 1][col + 1]
      ) {
        score += 3;
      }
    }
  }

  // rule 3: finder-like patterns
  const pattern = [1, 0, 1, 1, 1, 0, 1];
  const hasPattern = (line, start) => {
    for (let i = 0; i < 7; i += 1) if (line[start + i] !== pattern[i]) return false;
    const before = line.slice(Math.max(0, start - 4), start);
    const after = line.slice(start + 7, start + 11);
    return (
      before.every((value) => value === 0) ||
      after.every((value) => value === 0) ||
      before.length + after.length === 0
    );
  };
  for (let i = 0; i < size; i += 1) {
    const row = matrix[i];
    const col = matrix.map((line) => line[i]);
    for (let start = 0; start <= size - 7; start += 1) {
      if (hasPattern(row, start)) score += 40;
      if (hasPattern(col, start)) score += 40;
    }
  }

  // rule 4: dark/light balance
  const dark = matrix.flat().filter(Boolean).length;
  const ratio = (dark * 100) / (size * size);
  score += Math.floor(Math.abs(ratio - 50) / 5) * 10;
  return score;
}

/**
 * @param {string} text
 * @returns {{ size: number, modules: number[][], version: number, mask: number }}
 */
export function qrMatrix(text) {
  const length = utf8Bytes(text).length;
  const version = pickVersion(length);
  const codewords = interleave(encodeCodewords(text, version), version);

  let best = null;
  for (let mask = 0; mask < 8; mask += 1) {
    const modules = buildMatrix(version, codewords, mask);
    const score = penaltyScore(modules);
    if (!best || score < best.score) best = { score, modules, mask };
  }
  return { size: best.modules.length, modules: best.modules, version, mask: best.mask };
}

/**
 * Renders the QR as a single SVG path, one rect per horizontal run of dark modules.
 * Compact (~2-3 kB for a UPI string) and crisp at any size.
 */
export function qrSvgPath(text) {
  const { size, modules } = qrMatrix(text);
  const parts = [];
  for (let row = 0; row < size; row += 1) {
    let col = 0;
    while (col < size) {
      if (!modules[row][col]) {
        col += 1;
        continue;
      }
      let run = 1;
      while (col + run < size && modules[row][col + run]) run += 1;
      parts.push(`M${col} ${row}h${run}v1h-${run}z`);
      col += run;
    }
  }
  return { size, d: parts.join("") };
}
