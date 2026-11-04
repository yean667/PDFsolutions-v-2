import {
  PDFDocument,
  PDFName,
  PDFDict,
  PDFArray,
  PDFRawStream,
  PDFStream,
  PDFNumber,
  PDFRef,
  PDFBool,
  PDFObject,
  decodePDFRawStream,
} from 'pdf-lib';
import {
  pdfjsLib,
  safeCloneArrayBuffer,
  safeCloneUint8Array,
  getSafePdfBytes,
  createPdfLoadingTask,
  cleanupPdfDocument,
} from './pdfjsConfig';
import { formatBytes, validatePdfBytes } from './pdfUtils';

export type CompressionLevel = 'extreme' | 'recommended' | 'less';

export interface ImageOptimizationRecord {
  objectRef: string;
  originalWidth: number;
  originalHeight: number;
  optimizedWidth: number;
  optimizedHeight: number;
  originalBytes: number;
  optimizedBytes: number;
  filterUsed: string;
}

export interface CompressionDiagnostics {
  originalSizeBytes: number;
  outputSizeBytes: number;
  compressionMethod: string;
  imagesDetected: number;
  imagesRecompressed: number;
  imageDimensions: ImageOptimizationRecord[];
  compressionErrors: string[];
  processingDurationMs: number;
}

export interface CompressResult {
  outputBuffer: Uint8Array;
  originalSize: number;
  outputSize: number;
  bytesSaved: number;
  percentageReduced: number;
  alreadyOptimized: boolean;
  message: string;
  diagnostics: CompressionDiagnostics;
}

interface LevelConfig {
  maxDimension: number;
  jpegQuality: number; // 0.0 - 1.0
  pageScale: number;
  stripMetadata: boolean;
}

const LEVEL_CONFIGS: Record<CompressionLevel, LevelConfig> = {
  less: {
    maxDimension: 2200,
    jpegQuality: 0.82,
    pageScale: 1.5,
    stripMetadata: false,
  },
  recommended: {
    maxDimension: 1400,
    jpegQuality: 0.65,
    pageScale: 1.2,
    stripMetadata: true,
  },
  extreme: {
    maxDimension: 960,
    jpegQuality: 0.42,
    pageScale: 0.95,
    stripMetadata: true,
  },
};

// ============================================================================
// Pure-TypeScript Baseline JPEG Encoder & Decoder (Works in Browser & Node.js)
// ============================================================================

const STD_LUMA_QUANT = [
  16, 11, 10, 16, 24, 40, 51, 61,
  12, 12, 14, 19, 26, 58, 60, 55,
  14, 13, 16, 24, 40, 57, 69, 56,
  14, 17, 22, 29, 51, 87, 80, 62,
  18, 22, 37, 56, 68, 109, 103, 77,
  24, 35, 55, 64, 81, 104, 113, 92,
  49, 64, 78, 87, 103, 121, 120, 101,
  72, 92, 95, 98, 112, 100, 103, 99,
];

const STD_CHROMA_QUANT = [
  17, 18, 24, 47, 99, 99, 99, 99,
  18, 21, 26, 66, 99, 99, 99, 99,
  24, 26, 56, 99, 99, 99, 99, 99,
  47, 66, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99, 99,
];

const ZIGZAG = [
   0,  1,  5,  6, 14, 15, 27, 28,
   2,  4,  7, 13, 16, 26, 29, 42,
   3,  8, 12, 17, 25, 30, 41, 43,
   9, 11, 18, 24, 31, 40, 44, 53,
  10, 19, 23, 32, 39, 45, 52, 54,
  20, 22, 33, 38, 46, 51, 55, 60,
  21, 34, 37, 47, 50, 56, 59, 61,
  35, 36, 48, 49, 57, 58, 62, 63,
];

const UNZIGZAG = [
   0,  1,  8, 16,  9,  2,  3, 10,
  17, 24, 32, 25, 18, 11,  4,  5,
  12, 19, 26, 33, 40, 48, 41, 34,
  27, 20, 13,  6,  7, 14, 21, 28,
  35, 42, 49, 56, 57, 50, 43, 36,
  29, 22, 15, 23, 30, 37, 44, 51,
  58, 59, 52, 45, 38, 31, 39, 46,
  53, 60, 61, 54, 47, 55, 62, 63,
];

const STD_DC_LUMA_NRCODES = [0, 0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0];
const STD_DC_LUMA_VALUES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

const STD_DC_CHROMA_NRCODES = [0, 0, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0];
const STD_DC_CHROMA_VALUES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

const STD_AC_LUMA_NRCODES = [0, 0, 2, 1, 3, 3, 2, 4, 3, 5, 5, 4, 4, 0, 0, 1, 0x7d];
const STD_AC_LUMA_VALUES = [
  0x01, 0x02, 0x03, 0x00, 0x04, 0x11, 0x05, 0x12,
  0x21, 0x31, 0x41, 0x06, 0x13, 0x51, 0x61, 0x07,
  0x22, 0x71, 0x14, 0x32, 0x81, 0x91, 0xa1, 0x08,
  0x23, 0x42, 0xb1, 0xc1, 0x15, 0x52, 0xd1, 0xf0,
  0x24, 0x33, 0x62, 0x72, 0x82, 0x09, 0x0a, 0x16,
  0x17, 0x18, 0x19, 0x1a, 0x25, 0x26, 0x27, 0x28,
  0x29, 0x2a, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39,
  0x3a, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49,
  0x4a, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59,
  0x5a, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69,
  0x6a, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79,
  0x7a, 0x83, 0x84, 0x85, 0x86, 0x87, 0x88, 0x89,
  0x8a, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97, 0x98,
  0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5, 0xa6, 0xa7,
  0xa8, 0xa9, 0xaa, 0xb2, 0xb3, 0xb4, 0xb5, 0xb6,
  0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3, 0xc4, 0xc5,
  0xc6, 0xc7, 0xc8, 0xc9, 0xca, 0xd2, 0xd3, 0xd4,
  0xd5, 0xd6, 0xd7, 0xd8, 0xd9, 0xda, 0xe1, 0xe2,
  0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea,
  0xf1, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7, 0xf8,
  0xf9, 0xfa,
];

const STD_AC_CHROMA_NRCODES = [0, 0, 2, 1, 2, 4, 4, 3, 4, 7, 5, 4, 4, 0, 1, 2, 0x77];
const STD_AC_CHROMA_VALUES = [
  0x00, 0x01, 0x02, 0x03, 0x11, 0x04, 0x05, 0x21,
  0x31, 0x06, 0x12, 0x41, 0x51, 0x07, 0x61, 0x71,
  0x13, 0x22, 0x32, 0x81, 0x08, 0x14, 0x42, 0x91,
  0xa1, 0xb1, 0xc1, 0x09, 0x23, 0x33, 0x52, 0xf0,
  0x15, 0x62, 0x72, 0xd1, 0x0a, 0x16, 0x24, 0x34,
  0xe1, 0x25, 0xf1, 0x17, 0x18, 0x19, 0x1a, 0x26,
  0x27, 0x28, 0x29, 0x2a, 0x35, 0x36, 0x37, 0x38,
  0x39, 0x3a, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48,
  0x49, 0x4a, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58,
  0x59, 0x5a, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68,
  0x69, 0x6a, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78,
  0x79, 0x7a, 0x82, 0x83, 0x84, 0x85, 0x86, 0x87,
  0x88, 0x89, 0x8a, 0x92, 0x93, 0x94, 0x95, 0x96,
  0x97, 0x98, 0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5,
  0xa6, 0xa7, 0xa8, 0xa9, 0xaa, 0xb2, 0xb3, 0xb4,
  0xb5, 0xb6, 0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3,
  0xc4, 0xc5, 0xc6, 0xc7, 0xc8, 0xc9, 0xca, 0xd2,
  0xd3, 0xd4, 0xd5, 0xd6, 0xd7, 0xd8, 0xd9, 0xda,
  0xe2, 0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9,
  0xea, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7, 0xf8,
  0xf9, 0xfa,
];

function computeHuffmanTable(nrcodes: number[], values: number[]): [number, number][] {
  const table: [number, number][] = new Array(256);
  let posInTable = 0;
  let codeValue = 0;
  for (let k = 1; k <= 16; k++) {
    for (let i = 1; i <= nrcodes[k]; i++) {
      table[values[posInTable]] = [codeValue, k];
      posInTable++;
      codeValue++;
    }
    codeValue <<= 1;
  }
  return table;
}

const YDC_HT = computeHuffmanTable(STD_DC_LUMA_NRCODES, STD_DC_LUMA_VALUES);
const UVDC_HT = computeHuffmanTable(STD_DC_CHROMA_NRCODES, STD_DC_CHROMA_VALUES);
const YAC_HT = computeHuffmanTable(STD_AC_LUMA_NRCODES, STD_AC_LUMA_VALUES);
const UVAC_HT = computeHuffmanTable(STD_AC_CHROMA_NRCODES, STD_AC_CHROMA_VALUES);

const AAN_SCALE_FACTOR = [
  1.0, 1.387039845, 1.306562965, 1.175875602,
  1.0, 0.785694958, 0.541196100, 0.275899379,
];

/**
 * Encodes a raw RGB (3 bytes/px) buffer into a baseline JFIF JPEG.
 */
export function encodeBaselineJpeg(
  rgb: Uint8Array,
  width: number,
  height: number,
  qualityFloat: number
): Uint8Array {
  const quality = Math.max(1, Math.min(100, Math.round(qualityFloat * 100)));
  const sf = quality < 50 ? Math.floor(5000 / quality) : Math.floor(200 - quality * 2);

  const yTable = new Uint8Array(64);
  const uvTable = new Uint8Array(64);
  const fdtblY = new Float32Array(64);
  const fdtblUV = new Float32Array(64);

  for (let i = 0; i < 64; i++) {
    let yq = Math.floor((STD_LUMA_QUANT[i] * sf + 50) / 100);
    yq = Math.max(1, Math.min(255, yq));
    yTable[ZIGZAG[i]] = yq;

    let uvq = Math.floor((STD_CHROMA_QUANT[i] * sf + 50) / 100);
    uvq = Math.max(1, Math.min(255, uvq));
    uvTable[ZIGZAG[i]] = uvq;
  }

  let k = 0;
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      fdtblY[k] = 1.0 / (yTable[ZIGZAG[k]] * AAN_SCALE_FACTOR[row] * AAN_SCALE_FACTOR[col] * 8.0);
      fdtblUV[k] = 1.0 / (uvTable[ZIGZAG[k]] * AAN_SCALE_FACTOR[row] * AAN_SCALE_FACTOR[col] * 8.0);
      k++;
    }
  }

  const out: number[] = [];
  const writeByte = (b: number) => out.push(b & 0xff);
  const writeWord = (w: number) => {
    out.push((w >> 8) & 0xff);
    out.push(w & 0xff);
  };

  let bytenew = 0;
  let bytepos = 7;

  const writeBits = (bs: [number, number]) => {
    const val = bs[0];
    let posval = bs[1] - 1;
    while (posval >= 0) {
      if (val & (1 << posval)) {
        bytenew |= 1 << bytepos;
      }
      posval--;
      bytepos--;
      if (bytepos < 0) {
        if (bytenew === 0xff) {
          writeByte(0xff);
          writeByte(0x00);
        } else {
          writeByte(bytenew);
        }
        bytepos = 7;
        bytenew = 0;
      }
    }
  };

  const numCategory = (val: number): [number, number, number] => {
    const absVal = val < 0 ? -val : val;
    let nbits = 0;
    let tmp = absVal;
    while (tmp > 0) {
      tmp >>= 1;
      nbits++;
    }
    const code = val < 0 ? val + (1 << nbits) - 1 : val;
    return [code, nbits, nbits];
  };

  const fDCTQuant = (data: Float32Array, fdtbl: Float32Array, quantOut: Int32Array) => {
    let d0: number, d1: number, d2: number, d3: number, d4: number, d5: number, d6: number, d7: number;
    let dataOff = 0;
    for (let i = 0; i < 8; i++) {
      const tmp0 = data[dataOff + 0] + data[dataOff + 7];
      const tmp7 = data[dataOff + 0] - data[dataOff + 7];
      const tmp1 = data[dataOff + 1] + data[dataOff + 6];
      const tmp6 = data[dataOff + 1] - data[dataOff + 6];
      const tmp2 = data[dataOff + 2] + data[dataOff + 5];
      const tmp5 = data[dataOff + 2] - data[dataOff + 5];
      const tmp3 = data[dataOff + 3] + data[dataOff + 4];
      const tmp4 = data[dataOff + 3] - data[dataOff + 4];

      const tmp10 = tmp0 + tmp3;
      const tmp13 = tmp0 - tmp3;
      const tmp11 = tmp1 + tmp2;
      const tmp12 = tmp1 - tmp2;

      data[dataOff + 0] = tmp10 + tmp11;
      data[dataOff + 4] = tmp10 - tmp11;

      const z1 = (tmp12 + tmp13) * 0.707106781;
      data[dataOff + 2] = tmp13 + z1;
      data[dataOff + 6] = tmp13 - z1;

      const tmp10b = tmp4 + tmp5;
      const tmp11b = tmp5 + tmp6;
      const tmp12b = tmp6 + tmp7;

      const z5 = (tmp10b - tmp12b) * 0.382683433;
      const z2 = 0.541196100 * tmp10b + z5;
      const z4 = 1.306562965 * tmp12b + z5;
      const z3 = tmp11b * 0.707106781;

      const z11 = tmp7 + z3;
      const z13 = tmp7 - z3;

      data[dataOff + 5] = z13 + z2;
      data[dataOff + 3] = z13 - z2;
      data[dataOff + 1] = z11 + z4;
      data[dataOff + 7] = z11 - z4;

      dataOff += 8;
    }

    dataOff = 0;
    for (let i = 0; i < 8; i++) {
      d0 = data[dataOff + 0];
      d1 = data[dataOff + 8];
      d2 = data[dataOff + 16];
      d3 = data[dataOff + 24];
      d4 = data[dataOff + 32];
      d5 = data[dataOff + 40];
      d6 = data[dataOff + 48];
      d7 = data[dataOff + 56];

      const tmp0p2 = d0 + d7;
      const tmp7p2 = d0 - d7;
      const tmp1p2 = d1 + d6;
      const tmp6p2 = d1 - d6;
      const tmp2p2 = d2 + d5;
      const tmp5p2 = d2 - d5;
      const tmp3p2 = d3 + d4;
      const tmp4p2 = d3 - d4;

      const tmp10p2 = tmp0p2 + tmp3p2;
      const tmp13p2 = tmp0p2 - tmp3p2;
      const tmp11p2 = tmp1p2 + tmp2p2;
      const tmp12p2 = tmp1p2 - tmp2p2;

      data[dataOff + 0] = tmp10p2 + tmp11p2;
      data[dataOff + 32] = tmp10p2 - tmp11p2;

      const z1p2 = (tmp12p2 + tmp13p2) * 0.707106781;
      data[dataOff + 16] = tmp13p2 + z1p2;
      data[dataOff + 48] = tmp13p2 - z1p2;

      const tmp10bp2 = tmp4p2 + tmp5p2;
      const tmp11bp2 = tmp5p2 + tmp6p2;
      const tmp12bp2 = tmp6p2 + tmp7p2;

      const z5p2 = (tmp10bp2 - tmp12bp2) * 0.382683433;
      const z2p2 = 0.541196100 * tmp10bp2 + z5p2;
      const z4p2 = 1.306562965 * tmp12bp2 + z5p2;
      const z3p2 = tmp11bp2 * 0.707106781;

      const z11p2 = tmp7p2 + z3p2;
      const z13p2 = tmp7p2 - z3p2;

      data[dataOff + 40] = z13p2 + z2p2;
      data[dataOff + 24] = z13p2 - z2p2;
      data[dataOff + 8] = z11p2 + z4p2;
      data[dataOff + 56] = z11p2 - z4p2;

      dataOff++;
    }

    for (let i = 0; i < 64; i++) {
      const fval = data[i] * fdtbl[i];
      quantOut[ZIGZAG[i]] = fval > 0.0 ? Math.floor(fval + 0.5) : Math.ceil(fval - 0.5);
    }
  };

  const processDU = (
    cdt: Float32Array,
    fdtbl: Float32Array,
    dc: number,
    htdc: [number, number][],
    htac: [number, number][],
    du: Int32Array
  ): number => {
    fDCTQuant(cdt, fdtbl, du);
    const diff = du[0] - dc;
    dc = du[0];

    if (diff === 0) {
      writeBits(htdc[0]);
    } else {
      const [code, len, cat] = numCategory(diff);
      writeBits(htdc[cat]);
      writeBits([code, len]);
    }

    let end0pos = 63;
    while (end0pos > 0 && du[end0pos] === 0) end0pos--;

    if (end0pos === 0) {
      writeBits(htac[0x00]);
      return dc;
    }

    let i = 1;
    while (i <= end0pos) {
      const startpos = i;
      while (du[i] === 0 && i <= end0pos) i++;
      let nrzeroes = i - startpos;
      if (nrzeroes >= 16) {
        const nrmarker = nrzeroes >> 4;
        for (let nrm = 1; nrm <= nrmarker; nrm++) writeBits(htac[0xf0]);
        nrzeroes &= 0xf;
      }
      const [code, len, cat] = numCategory(du[i]);
      writeBits(htac[(nrzeroes << 4) + cat]);
      writeBits([code, len]);
      i++;
    }

    if (end0pos !== 63) {
      writeBits(htac[0x00]);
    }
    return dc;
  };

  // SOI
  writeWord(0xffd8);
  // APP0 JFIF
  writeWord(0xffe0);
  writeWord(16);
  writeByte(0x4a); // J
  writeByte(0x46); // F
  writeByte(0x49); // I
  writeByte(0x46); // F
  writeByte(0x00);
  writeByte(1);
  writeByte(1);
  writeByte(0);
  writeWord(1);
  writeWord(1);
  writeByte(0);
  writeByte(0);

  // DQT
  writeWord(0xffdb);
  writeWord(132);
  writeByte(0);
  for (let i = 0; i < 64; i++) writeByte(yTable[i]);
  writeByte(1);
  for (let i = 0; i < 64; i++) writeByte(uvTable[i]);

  // SOF0 (Baseline 4:4:4)
  writeWord(0xffc0);
  writeWord(17);
  writeByte(8);
  writeWord(height);
  writeWord(width);
  writeByte(3);
  writeByte(1);
  writeByte(0x11);
  writeByte(0);
  writeByte(2);
  writeByte(0x11);
  writeByte(1);
  writeByte(3);
  writeByte(0x11);
  writeByte(1);

  // DHT
  writeWord(0xffc4);
  const dhtLen =
    2 +
    1 + 16 + STD_DC_LUMA_VALUES.length +
    1 + 16 + STD_AC_LUMA_VALUES.length +
    1 + 16 + STD_DC_CHROMA_VALUES.length +
    1 + 16 + STD_AC_CHROMA_VALUES.length;
  writeWord(dhtLen);

  writeByte(0x00);
  for (let i = 1; i <= 16; i++) writeByte(STD_DC_LUMA_NRCODES[i]);
  for (let i = 0; i < STD_DC_LUMA_VALUES.length; i++) writeByte(STD_DC_LUMA_VALUES[i]);

  writeByte(0x10);
  for (let i = 1; i <= 16; i++) writeByte(STD_AC_LUMA_NRCODES[i]);
  for (let i = 0; i < STD_AC_LUMA_VALUES.length; i++) writeByte(STD_AC_LUMA_VALUES[i]);

  writeByte(0x01);
  for (let i = 1; i <= 16; i++) writeByte(STD_DC_CHROMA_NRCODES[i]);
  for (let i = 0; i < STD_DC_CHROMA_VALUES.length; i++) writeByte(STD_DC_CHROMA_VALUES[i]);

  writeByte(0x11);
  for (let i = 1; i <= 16; i++) writeByte(STD_AC_CHROMA_NRCODES[i]);
  for (let i = 0; i < STD_AC_CHROMA_VALUES.length; i++) writeByte(STD_AC_CHROMA_VALUES[i]);

  // SOS
  writeWord(0xffda);
  writeWord(12);
  writeByte(3);
  writeByte(1);
  writeByte(0x00);
  writeByte(2);
  writeByte(0x11);
  writeByte(3);
  writeByte(0x11);
  writeByte(0);
  writeByte(0x3f);
  writeByte(0);

  const ydu = new Float32Array(64);
  const udu = new Float32Array(64);
  const vdu = new Float32Array(64);
  const quantScratch = new Int32Array(64);

  let dcy = 0;
  let dcu = 0;
  let dcv = 0;

  for (let ypos = 0; ypos < height; ypos += 8) {
    for (let xpos = 0; xpos < width; xpos += 8) {
      let pos = 0;
      for (let y = 0; y < 8; y++) {
        const sy = Math.min(ypos + y, height - 1);
        const rowOffset = sy * width * 3;
        for (let x = 0; x < 8; x++) {
          const sx = Math.min(xpos + x, width - 1);
          const idx = rowOffset + sx * 3;
          const r = rgb[idx];
          const g = rgb[idx + 1];
          const b = rgb[idx + 2];

          ydu[pos] = 0.299 * r + 0.587 * g + 0.114 * b - 128.0;
          udu[pos] = -0.168736 * r - 0.331264 * g + 0.5 * b;
          vdu[pos] = 0.5 * r - 0.418688 * g - 0.081312 * b;
          pos++;
        }
      }
      dcy = processDU(ydu, fdtblY, dcy, YDC_HT, YAC_HT, quantScratch);
      dcu = processDU(udu, fdtblUV, dcu, UVDC_HT, UVAC_HT, quantScratch);
      dcv = processDU(vdu, fdtblUV, dcv, UVDC_HT, UVAC_HT, quantScratch);
    }
  }

  if (bytepos >= 0) {
    writeBits([(1 << (bytepos + 1)) - 1, bytepos + 1]);
  }

  // EOI
  writeWord(0xffd9);
  return new Uint8Array(out);
}

/**
 * Decodes a baseline JPEG (SOF0, 1 or 3 components) into raw RGB pixels.
 * Used as fallback when HTML5 Canvas is unavailable (e.g. Node test environment).
 */
export function decodeBaselineJpeg(jpegBytes: Uint8Array): { width: number; height: number; rgb: Uint8Array } | null {
  try {
    if (jpegBytes.length < 4 || jpegBytes[0] !== 0xff || jpegBytes[1] !== 0xd8) return null;

    const quantTables: Int32Array[] = [];
    interface HuffTree {
      maxCode: Int32Array;
      valPtr: Int32Array;
      values: Uint8Array;
    }
    const dcTables: HuffTree[] = [];
    const acTables: HuffTree[] = [];

    let width = 0;
    let height = 0;
    interface CompInfo {
      id: number;
      h: number;
      v: number;
      qId: number;
      dcId: number;
      acId: number;
      pred: number;
      blocksPerMcu: number;
      blocks: Int32Array[];
    }
    const comps: CompInfo[] = [];
    let maxH = 1;
    let maxV = 1;
    let restartInterval = 0;

    let pos = 2;
    while (pos < jpegBytes.length) {
      if (jpegBytes[pos] !== 0xff) {
        pos++;
        continue;
      }
      while (pos < jpegBytes.length && jpegBytes[pos] === 0xff) pos++;
      if (pos >= jpegBytes.length) break;
      const marker = jpegBytes[pos++];

      if (marker === 0xd9) break; // EOI
      if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) continue;

      const len = (jpegBytes[pos] << 8) | jpegBytes[pos + 1];
      const segEnd = pos + len;
      pos += 2;

      if (marker === 0xdb) {
        // DQT
        while (pos < segEnd) {
          const info = jpegBytes[pos++];
          const pq = info >> 4;
          const tq = info & 0x0f;
          const table = new Int32Array(64);
          for (let i = 0; i < 64; i++) {
            if (pq === 0) {
              table[UNZIGZAG[i]] = jpegBytes[pos++];
            } else {
              table[UNZIGZAG[i]] = (jpegBytes[pos] << 8) | jpegBytes[pos + 1];
              pos += 2;
            }
          }
          quantTables[tq] = table;
        }
      } else if (marker === 0xc0) {
        // SOF0 Baseline
        const precision = jpegBytes[pos++];
        if (precision !== 8) return null;
        height = (jpegBytes[pos] << 8) | jpegBytes[pos + 1];
        pos += 2;
        width = (jpegBytes[pos] << 8) | jpegBytes[pos + 1];
        pos += 2;
        const numComps = jpegBytes[pos++];
        if (numComps !== 1 && numComps !== 3) return null;
        for (let i = 0; i < numComps; i++) {
          const id = jpegBytes[pos++];
          const hv = jpegBytes[pos++];
          const h = hv >> 4;
          const v = hv & 0x0f;
          const qId = jpegBytes[pos++];
          if (h > maxH) maxH = h;
          if (v > maxV) maxV = v;
          comps.push({
            id,
            h,
            v,
            qId,
            dcId: 0,
            acId: 0,
            pred: 0,
            blocksPerMcu: h * v,
            blocks: [],
          });
        }
      } else if (marker === 0xc4) {
        // DHT
        while (pos < segEnd) {
          const info = jpegBytes[pos++];
          const tc = info >> 4;
          const th = info & 0x0f;
          const counts = new Uint8Array(17);
          let total = 0;
          for (let i = 1; i <= 16; i++) {
            counts[i] = jpegBytes[pos++];
            total += counts[i];
          }
          const values = new Uint8Array(total);
          for (let i = 0; i < total; i++) values[i] = jpegBytes[pos++];

          const maxCode = new Int32Array(18).fill(-1);
          const valPtr = new Int32Array(18);
          let code = 0;
          let k = 0;
          for (let i = 1; i <= 16; i++) {
            if (counts[i] > 0) {
              valPtr[i] = k - code;
              k += counts[i];
              code += counts[i];
              maxCode[i] = code - 1;
            }
            code <<= 1;
          }
          if (tc === 0) dcTables[th] = { maxCode, valPtr, values };
          else acTables[th] = { maxCode, valPtr, values };
        }
      } else if (marker === 0xdd) {
        // DRI
        restartInterval = (jpegBytes[pos] << 8) | jpegBytes[pos + 1];
      } else if (marker === 0xda) {
        // SOS
        if (width === 0 || height === 0 || comps.length === 0) return null;
        const ns = jpegBytes[pos++];
        for (let i = 0; i < ns; i++) {
          const cs = jpegBytes[pos++];
          const tdta = jpegBytes[pos++];
          const comp = comps.find((c) => c.id === cs) || comps[i];
          if (comp) {
            comp.dcId = tdta >> 4;
            comp.acId = tdta & 0x0f;
          }
        }
        pos = segEnd;

        // Entropy decoding
        let bitBuf = 0;
        let bitCount = 0;

        const nextBit = (): number => {
          if (bitCount === 0) {
            if (pos >= jpegBytes.length) return 0;
            let b = jpegBytes[pos++];
            if (b === 0xff) {
              while (pos < jpegBytes.length && jpegBytes[pos] === 0xff) pos++;
              const next = jpegBytes[pos++];
              if (next !== 0x00) {
                // Marker inside stream (e.g. RSTn)
                return 0;
              }
            }
            bitBuf = b;
            bitCount = 8;
          }
          bitCount--;
          return (bitBuf >> bitCount) & 1;
        };

        const readBits = (n: number): number => {
          let v = 0;
          for (let i = 0; i < n; i++) v = (v << 1) | nextBit();
          return v;
        };

        const decodeHuff = (tree: HuffTree): number => {
          let code = 0;
          for (let len = 1; len <= 16; len++) {
            code = (code << 1) | nextBit();
            if (code <= tree.maxCode[len]) {
              return tree.values[tree.valPtr[len] + code];
            }
          }
          return 0;
        };

        const receiveExtend = (ssss: number): number => {
          if (ssss === 0) return 0;
          const vt = readBits(ssss);
          if (vt < 1 << (ssss - 1)) {
            return vt + (-1 << ssss) + 1;
          }
          return vt;
        };

        const idct8x8 = (coefs: Int32Array, qTable: Int32Array, outPixels: Uint8Array) => {
          const ws = new Float32Array(64);
          for (let i = 0; i < 8; i++) {
            const s0 = coefs[i] * qTable[i];
            const s1 = coefs[i + 8] * qTable[i + 8];
            const s2 = coefs[i + 16] * qTable[i + 16];
            const s3 = coefs[i + 24] * qTable[i + 24];
            const s4 = coefs[i + 32] * qTable[i + 32];
            const s5 = coefs[i + 40] * qTable[i + 40];
            const s6 = coefs[i + 48] * qTable[i + 48];
            const s7 = coefs[i + 56] * qTable[i + 56];

            const p2 = s2;
            const p3 = s6;
            const p1 = (p2 + p3) * 0.5411961;
            const t2 = p1 - p3 * 1.847759065;
            const t3 = p1 + p2 * 0.765366865;
            const t0 = (s0 + s4) * 0.5;
            const t1 = (s0 - s4) * 0.5;
            const x0 = t0 + t3;
            const x3 = t0 - t3;
            const x1 = t1 + t2;
            const x2 = t1 - t2;

            let o0 = s7;
            let o1 = s5;
            let o2 = s3;
            let o3 = s1;
            const p4 = o0 + o2;
            const p5 = o1 + o3;
            const p6 = o0 + o3;
            const p7 = o1 + o2;
            const p8 = (p6 + p7) * 1.175875602;
            o0 *= 0.298631336;
            o1 *= 2.053119869;
            o2 *= 3.072711026;
            o3 *= 1.501321110;
            const k1 = p4 * -0.899976223;
            const k2 = p5 * -2.562915447;
            const k3 = p6 * -1.961570560 + p8;
            const k4 = p7 * -0.390180644 + p8;
            o0 += k1 + k3;
            o1 += k2 + k4;
            o2 += k1 + k4;
            o3 += k2 + k3;

            ws[i] = x0 + o3;
            ws[i + 56] = x0 - o3;
            ws[i + 8] = x1 + o2;
            ws[i + 48] = x1 - o2;
            ws[i + 16] = x2 + o1;
            ws[i + 40] = x2 - o1;
            ws[i + 24] = x3 + o0;
            ws[i + 32] = x3 - o0;
          }

          for (let row = 0; row < 64; row += 8) {
            const s0 = ws[row];
            const s1 = ws[row + 1];
            const s2 = ws[row + 2];
            const s3 = ws[row + 3];
            const s4 = ws[row + 4];
            const s5 = ws[row + 5];
            const s6 = ws[row + 6];
            const s7 = ws[row + 7];

            const p2 = s2;
            const p3 = s6;
            const p1 = (p2 + p3) * 0.5411961;
            const t2 = p1 - p3 * 1.847759065;
            const t3 = p1 + p2 * 0.765366865;
            const t0 = (s0 + s4) * 0.5;
            const t1 = (s0 - s4) * 0.5;
            const x0 = t0 + t3;
            const x3 = t0 - t3;
            const x1 = t1 + t2;
            const x2 = t1 - t2;

            let o0 = s7;
            let o1 = s5;
            let o2 = s3;
            let o3 = s1;
            const p4 = o0 + o2;
            const p5 = o1 + o3;
            const p6 = o0 + o3;
            const p7 = o1 + o2;
            const p8 = (p6 + p7) * 1.175875602;
            o0 *= 0.298631336;
            o1 *= 2.053119869;
            o2 *= 3.072711026;
            o3 *= 1.501321110;
            const k1 = p4 * -0.899976223;
            const k2 = p5 * -2.562915447;
            const k3 = p6 * -1.961570560 + p8;
            const k4 = p7 * -0.390180644 + p8;
            o0 += k1 + k3;
            o1 += k2 + k4;
            o2 += k1 + k4;
            o3 += k2 + k3;

            const clamp = (v: number) => {
              const iv = Math.round(v * 0.25 + 128);
              return iv < 0 ? 0 : iv > 255 ? 255 : iv;
            };
            outPixels[row + 0] = clamp(x0 + o3);
            outPixels[row + 7] = clamp(x0 - o3);
            outPixels[row + 1] = clamp(x1 + o2);
            outPixels[row + 6] = clamp(x1 - o2);
            outPixels[row + 2] = clamp(x2 + o1);
            outPixels[row + 5] = clamp(x2 - o1);
            outPixels[row + 3] = clamp(x3 + o0);
            outPixels[row + 4] = clamp(x3 - o0);
          }
        };

        const mcuW = maxH * 8;
        const mcuH = maxV * 8;
        const mcusX = Math.ceil(width / mcuW);
        const mcusY = Math.ceil(height / mcuH);
        const rgb = new Uint8Array(width * height * 3);

        const coefBlock = new Int32Array(64);
        const compBlocks: Uint8Array[][] = comps.map((c) =>
          Array.from({ length: c.h * c.v }, () => new Uint8Array(64))
        );

        let mcuCount = 0;
        for (let my = 0; my < mcusY; my++) {
          for (let mx = 0; mx < mcusX; mx++) {
            if (restartInterval > 0 && mcuCount > 0 && mcuCount % restartInterval === 0) {
              bitCount = 0;
              for (const c of comps) c.pred = 0;
              if (pos + 1 < jpegBytes.length && jpegBytes[pos] === 0xff && jpegBytes[pos + 1] >= 0xd0 && jpegBytes[pos + 1] <= 0xd7) {
                pos += 2;
              }
            }
            mcuCount++;

            for (let ci = 0; ci < comps.length; ci++) {
              const c = comps[ci];
              const dcT = dcTables[c.dcId];
              const acT = acTables[c.acId];
              const qT = quantTables[c.qId];
              if (!dcT || !acT || !qT) return null;

              for (let bi = 0; bi < c.blocksPerMcu; bi++) {
                coefBlock.fill(0);
                const t = decodeHuff(dcT);
                const diff = receiveExtend(t);
                c.pred += diff;
                coefBlock[0] = c.pred;

                let k = 1;
                while (k < 64) {
                  const rs = decodeHuff(acT);
                  const r = rs >> 4;
                  const s = rs & 0x0f;
                  if (s === 0) {
                    if (r === 15) {
                      k += 16;
                      continue;
                    }
                    break;
                  }
                  k += r;
                  if (k < 64) {
                    coefBlock[UNZIGZAG[k]] = receiveExtend(s);
                  }
                  k++;
                }

                idct8x8(coefBlock, qT, compBlocks[ci][bi]);
              }
            }

            // Write MCU pixels to RGB
            for (let py = 0; py < mcuH; py++) {
              const iy = my * mcuH + py;
              if (iy >= height) break;
              for (let px = 0; px < mcuW; px++) {
                const ix = mx * mcuW + px;
                if (ix >= width) break;
                const dstIdx = (iy * width + ix) * 3;

                if (comps.length === 1) {
                  const yVal = compBlocks[0][0][(py & 7) * 8 + (px & 7)];
                  rgb[dstIdx] = yVal;
                  rgb[dstIdx + 1] = yVal;
                  rgb[dstIdx + 2] = yVal;
                } else {
                  const c0 = comps[0];
                  const yBx = (px * c0.h) / mcuW;
                  const yBy = (py * c0.v) / mcuH;
                  const yBlockIdx = Math.floor(yBy) * c0.h + Math.floor(yBx);
                  const ySubX = Math.floor((px * c0.h) / maxH) & 7;
                  const ySubY = Math.floor((py * c0.v) / maxV) & 7;
                  const Y = compBlocks[0][yBlockIdx][ySubY * 8 + ySubX];

                  const c1 = comps[1];
                  const cbSubX = Math.floor((px * c1.h) / maxH) & 7;
                  const cbSubY = Math.floor((py * c1.v) / maxV) & 7;
                  const Cb = compBlocks[1][0][cbSubY * 8 + cbSubX] - 128;

                  const c2 = comps[2];
                  const crSubX = Math.floor((px * c2.h) / maxH) & 7;
                  const crSubY = Math.floor((py * c2.v) / maxV) & 7;
                  const Cr = compBlocks[2][0][crSubY * 8 + crSubX] - 128;

                  const r = Y + 1.402 * Cr;
                  const g = Y - 0.344136 * Cb - 0.714136 * Cr;
                  const b = Y + 1.772 * Cb;

                  rgb[dstIdx] = r < 0 ? 0 : r > 255 ? 255 : Math.round(r);
                  rgb[dstIdx + 1] = g < 0 ? 0 : g > 255 ? 255 : Math.round(g);
                  rgb[dstIdx + 2] = b < 0 ? 0 : b > 255 ? 255 : Math.round(b);
                }
              }
            }
          }
        }
        return { width, height, rgb };
      } else {
        pos = segEnd;
      }
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * High-quality bilinear / box downscaling of RGB (3-channel) pixel buffers.
 */
export function resizeRgbPixels(
  src: Uint8Array,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number
): Uint8Array {
  if (srcW === dstW && srcH === dstH) return src;
  const dst = new Uint8Array(dstW * dstH * 3);
  const xRatio = srcW / dstW;
  const yRatio = srcH / dstH;

  for (let y = 0; y < dstH; y++) {
    const sy = y * yRatio;
    const y0 = Math.floor(sy);
    const y1 = Math.min(y0 + 1, srcH - 1);
    const wy = sy - y0;

    for (let x = 0; x < dstW; x++) {
      const sx = x * xRatio;
      const x0 = Math.floor(sx);
      const x1 = Math.min(x0 + 1, srcW - 1);
      const wx = sx - x0;

      const i00 = (y0 * srcW + x0) * 3;
      const i10 = (y0 * srcW + x1) * 3;
      const i01 = (y1 * srcW + x0) * 3;
      const i11 = (y1 * srcW + x1) * 3;
      const dstIdx = (y * dstW + x) * 3;

      for (let c = 0; c < 3; c++) {
        const top = src[i00 + c] * (1 - wx) + src[i10 + c] * wx;
        const bot = src[i01 + c] * (1 - wx) + src[i11 + c] * wx;
        dst[dstIdx + c] = Math.round(top * (1 - wy) + bot * wy);
      }
    }
  }
  return dst;
}

/**
 * Downscales 1-channel Grayscale / Alpha mask buffers.
 */
export function resizeGrayPixels(
  src: Uint8Array,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number
): Uint8Array {
  if (srcW === dstW && srcH === dstH) return src;
  const dst = new Uint8Array(dstW * dstH);
  const xRatio = srcW / dstW;
  const yRatio = srcH / dstH;

  for (let y = 0; y < dstH; y++) {
    const sy = Math.min(Math.floor(y * yRatio), srcH - 1);
    for (let x = 0; x < dstW; x++) {
      const sx = Math.min(Math.floor(x * xRatio), srcW - 1);
      dst[y * dstW + x] = src[sy * srcW + sx];
    }
  }
  return dst;
}

/**
 * Unfilters PNG Predictor (10..15) scanlines from a FlateDecode PDF stream.
 */
function unfilterPngPredictor(
  raw: Uint8Array,
  columns: number,
  colors: number,
  bitsPerComponent: number
): Uint8Array {
  const bpp = Math.max(1, Math.ceil((colors * bitsPerComponent) / 8));
  const rowBytes = Math.ceil((columns * colors * bitsPerComponent) / 8);
  const stride = rowBytes + 1; // +1 for PNG filter byte per row
  const rows = Math.floor(raw.byteLength / stride);
  if (rows <= 0 || raw.byteLength % stride !== 0) {
    return raw;
  }

  const out = new Uint8Array(rows * rowBytes);
  for (let r = 0; r < rows; r++) {
    const filterType = raw[r * stride];
    const srcStart = r * stride + 1;
    const dstStart = r * rowBytes;
    const prevStart = (r - 1) * rowBytes;

    for (let i = 0; i < rowBytes; i++) {
      const x = raw[srcStart + i];
      const a = i >= bpp ? out[dstStart + i - bpp] : 0;
      const b = r > 0 ? out[prevStart + i] : 0;
      const c = r > 0 && i >= bpp ? out[prevStart + i - bpp] : 0;

      let recon = x;
      if (filterType === 1) {
        recon = (x + a) & 0xff;
      } else if (filterType === 2) {
        recon = (x + b) & 0xff;
      } else if (filterType === 3) {
        recon = (x + ((a + b) >> 1)) & 0xff;
      } else if (filterType === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        const pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
        recon = (x + pr) & 0xff;
      }
      out[dstStart + i] = recon;
    }
  }
  return out;
}

/**
 * Converts a browser HTMLCanvasElement to a JPEG Uint8Array.
 */
async function canvasToJpegUint8Array(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
  if (typeof canvas.toBlob === 'function') {
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), 'image/jpeg', quality);
    });
    if (blob && blob.size > 0) {
      return new Uint8Array(await blob.arrayBuffer());
    }
  }
  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  const base64 = dataUrl.split(',')[1] || '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Recompresses a JPEG byte stream to target dimensions and quality.
 * Uses native HTML5 Canvas in browser and falls back to pure-TS codec when needed.
 */
async function recompressJpegBytes(
  jpegBytes: Uint8Array,
  targetW: number,
  targetH: number,
  quality: number
): Promise<Uint8Array | null> {
  if (typeof document !== 'undefined') {
    try {
      const cleanCopy = new Uint8Array(jpegBytes.byteLength);
      cleanCopy.set(jpegBytes);
      const blob = new Blob([cleanCopy], { type: 'image/jpeg' });

      let sourceDrawable: ImageBitmap | HTMLImageElement | null = null;
      if (typeof createImageBitmap === 'function') {
        try {
          sourceDrawable = await createImageBitmap(blob);
        } catch {
          sourceDrawable = null;
        }
      }

      if (!sourceDrawable) {
        sourceDrawable = await new Promise<HTMLImageElement | null>((resolve) => {
          const url = URL.createObjectURL(blob);
          const img = new Image();
          img.onload = () => {
            URL.revokeObjectURL(url);
            resolve(img);
          };
          img.onerror = () => {
            URL.revokeObjectURL(url);
            resolve(null);
          };
          img.src = url;
        });
      }

      if (sourceDrawable) {
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(sourceDrawable, 0, 0, targetW, targetH);
          if ('close' in sourceDrawable && typeof sourceDrawable.close === 'function') {
            sourceDrawable.close();
          }
          return await canvasToJpegUint8Array(canvas, quality);
        }
      }
    } catch {
      // Fall through to pure-TS decoder/encoder
    }
  }

  const decoded = decodeBaselineJpeg(jpegBytes);
  if (!decoded) return null;
  const resized = resizeRgbPixels(decoded.rgb, decoded.width, decoded.height, targetW, targetH);
  return encodeBaselineJpeg(resized, targetW, targetH, quality);
}

/**
 * Encodes raw RGB (3-channel) pixels into a JPEG at target dimensions & quality.
 * Uses native HTML5 Canvas in browser and falls back to pure-TS encoder in Node.js.
 */
async function encodeRgbPixelsToJpeg(
  rgb: Uint8Array,
  srcW: number,
  srcH: number,
  targetW: number,
  targetH: number,
  quality: number
): Promise<Uint8Array> {
  if (typeof document !== 'undefined' && typeof ImageData !== 'undefined') {
    try {
      const rgba = new Uint8ClampedArray(srcW * srcH * 4);
      for (let i = 0, j = 0; i < rgb.length; i += 3, j += 4) {
        rgba[j] = rgb[i];
        rgba[j + 1] = rgb[i + 1];
        rgba[j + 2] = rgb[i + 2];
        rgba[j + 3] = 255;
      }
      const srcCanvas = document.createElement('canvas');
      srcCanvas.width = srcW;
      srcCanvas.height = srcH;
      const srcCtx = srcCanvas.getContext('2d');
      if (srcCtx) {
        srcCtx.putImageData(new ImageData(rgba, srcW, srcH), 0, 0);
        if (srcW === targetW && srcH === targetH) {
          return await canvasToJpegUint8Array(srcCanvas, quality);
        }
        const dstCanvas = document.createElement('canvas');
        dstCanvas.width = targetW;
        dstCanvas.height = targetH;
        const dstCtx = dstCanvas.getContext('2d');
        if (dstCtx) {
          dstCtx.fillStyle = '#FFFFFF';
          dstCtx.fillRect(0, 0, targetW, targetH);
          dstCtx.imageSmoothingEnabled = true;
          dstCtx.imageSmoothingQuality = 'high';
          dstCtx.drawImage(srcCanvas, 0, 0, targetW, targetH);
          return await canvasToJpegUint8Array(dstCanvas, quality);
        }
      }
    } catch {
      // Fall through to pure-TS encoder
    }
  }

  const resized = resizeRgbPixels(rgb, srcW, srcH, targetW, targetH);
  return encodeBaselineJpeg(resized, targetW, targetH, quality);
}

// ============================================================================
// PDF Object Graph Inspection & In-Place Optimization
// ============================================================================

function getNumberFromDict(dict: PDFDict, key1: string, key2?: string): number | null {
  const v1 = dict.lookup(PDFName.of(key1));
  if (v1 instanceof PDFNumber) return v1.asNumber();
  if (key2) {
    const v2 = dict.lookup(PDFName.of(key2));
    if (v2 instanceof PDFNumber) return v2.asNumber();
  }
  return null;
}

function getFilterNames(dict: PDFDict): string[] {
  const filterObj = dict.lookup(PDFName.of('Filter')) || dict.lookup(PDFName.of('F'));
  if (filterObj instanceof PDFName) {
    return [filterObj.asString()];
  }
  if (filterObj instanceof PDFArray) {
    const names: string[] = [];
    for (let i = 0; i < filterObj.size(); i++) {
      const item = filterObj.lookup(i);
      if (item instanceof PDFName) names.push(item.asString());
    }
    return names;
  }
  return [];
}

function detectColorChannels(pdfDoc: PDFDocument, dict: PDFDict): number | null {
  const cs = dict.lookup(PDFName.of('ColorSpace')) || dict.lookup(PDFName.of('CS'));
  if (cs instanceof PDFName) {
    const name = cs.asString();
    if (name === '/DeviceRGB' || name === '/CalRGB') return 3;
    if (name === '/DeviceGray' || name === '/CalGray') return 1;
    if (name === '/DeviceCMYK') return 4;
    return null;
  }
  if (cs instanceof PDFArray && cs.size() >= 2) {
    const first = cs.lookup(0);
    if (first instanceof PDFName) {
      const typeName = first.asString();
      if (typeName === '/ICCBased') {
        const iccStream = cs.lookup(1);
        if (iccStream instanceof PDFRawStream || iccStream instanceof PDFStream) {
          const n = getNumberFromDict(iccStream.dict, 'N');
          if (n === 1 || n === 3 || n === 4) return n;
        }
      } else if (typeName === '/CalRGB') {
        return 3;
      } else if (typeName === '/CalGray') {
        return 1;
      }
    }
  }
  return null;
}

/**
 * Performs garbage collection of orphaned / unreferenced indirect objects
 * not reachable from Root or Info.
 */
function garbageCollectUnusedObjects(pdfDoc: PDFDocument): number {
  const context = pdfDoc.context;
  const visited = new Set<string>();

  const refKey = (ref: PDFRef) => `${ref.objectNumber}:${ref.generationNumber}`;

  const walk = (obj: PDFObject | undefined) => {
    if (!obj) return;
    if (obj instanceof PDFRef) {
      const key = refKey(obj);
      if (visited.has(key)) return;
      visited.add(key);
      const target = context.lookup(obj);
      if (target) walk(target);
      return;
    }
    if (obj instanceof PDFDict) {
      for (const [, val] of obj.entries()) {
        walk(val);
      }
      return;
    }
    if (obj instanceof PDFArray) {
      for (let i = 0; i < obj.size(); i++) {
        walk(obj.get(i));
      }
      return;
    }
    if (obj instanceof PDFRawStream || obj instanceof PDFStream) {
      walk(obj.dict);
    }
  };

  if (context.trailerInfo.Root) walk(context.trailerInfo.Root);
  if (context.trailerInfo.Info) walk(context.trailerInfo.Info);
  if (context.trailerInfo.Encrypt) walk(context.trailerInfo.Encrypt);

  let removed = 0;
  for (const [ref] of context.enumerateIndirectObjects()) {
    if (!visited.has(refKey(ref))) {
      context.delete(ref);
      removed++;
    }
  }
  return removed;
}

/**
 * Deduplicates byte-identical indirect streams in the PDF document.
 */
function deduplicateStreams(pdfDoc: PDFDocument): number {
  const context = pdfDoc.context;
  const canonicalByHash = new Map<string, { ref: PDFRef; stream: PDFRawStream }>();
  const redirectMap = new Map<string, PDFRef>();
  const refKey = (ref: PDFRef) => `${ref.objectNumber}:${ref.generationNumber}`;

  for (const [ref, obj] of context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream)) continue;
    if (obj.contents.byteLength < 256) continue;

    // Build fast fingerprint of dict + contents
    const len = obj.contents.byteLength;
    let h1 = 2166136261;
    const step = Math.max(1, Math.floor(len / 64));
    for (let i = 0; i < len; i += step) {
      h1 ^= obj.contents[i];
      h1 = Math.imul(h1, 16777619);
    }
    const subtype = obj.dict.get(PDFName.of('Subtype'))?.toString() || '';
    const filter = obj.dict.get(PDFName.of('Filter'))?.toString() || '';
    const w = obj.dict.get(PDFName.of('Width'))?.toString() || '';
    const h = obj.dict.get(PDFName.of('Height'))?.toString() || '';
    const key = `${subtype}|${filter}|${w}x${h}|${len}|${h1 >>> 0}`;

    const existing = canonicalByHash.get(key);
    if (existing) {
      // Verify exact byte equality
      let identical = existing.stream.contents.byteLength === obj.contents.byteLength;
      if (identical) {
        const a = existing.stream.contents;
        const b = obj.contents;
        for (let i = 0; i < a.length; i++) {
          if (a[i] !== b[i]) {
            identical = false;
            break;
          }
        }
      }
      if (identical) {
        redirectMap.set(refKey(ref), existing.ref);
      }
    } else {
      canonicalByHash.set(key, { ref, stream: obj });
    }
  }

  if (redirectMap.size === 0) return 0;

  const replaceRefs = (obj: PDFObject | undefined) => {
    if (!obj) return;
    if (obj instanceof PDFDict) {
      for (const [k, v] of obj.entries()) {
        if (v instanceof PDFRef) {
          const replacement = redirectMap.get(refKey(v));
          if (replacement) obj.set(k, replacement);
        } else {
          replaceRefs(v);
        }
      }
    } else if (obj instanceof PDFArray) {
      for (let i = 0; i < obj.size(); i++) {
        const v = obj.get(i);
        if (v instanceof PDFRef) {
          const replacement = redirectMap.get(refKey(v));
          if (replacement) obj.set(i, replacement);
        } else {
          replaceRefs(v);
        }
      }
    } else if (obj instanceof PDFRawStream || obj instanceof PDFStream) {
      replaceRefs(obj.dict);
    }
  };

  for (const [, obj] of context.enumerateIndirectObjects()) {
    replaceRefs(obj);
  }

  return redirectMap.size;
}

/**
 * Pass 1: In-place optimization of PDF objects, metadata, streams, and embedded images.
 */
async function optimizePdfInPlace(
  safeData: Uint8Array,
  config: LevelConfig
): Promise<{
  buffer: Uint8Array;
  foundImageCount: number;
  optimizedImageCount: number;
  imageRecords: ImageOptimizationRecord[];
  errors: string[];
  objectStreamMode: string;
}> {
  const pdfDoc = await PDFDocument.load(safeData.slice(0), {
    ignoreEncryption: true,
    updateMetadata: false,
  });
  const context = pdfDoc.context;

  // 1. Strip non-essential page and catalog bloat
  try {
    const catalogDict = pdfDoc.catalog;
    catalogDict.delete(PDFName.of('PieceInfo'));
    catalogDict.delete(PDFName.of('LastModified'));
    catalogDict.delete(PDFName.of('SpiderInfo'));
    if (config.stripMetadata) {
      catalogDict.delete(PDFName.of('Metadata'));
      delete context.trailerInfo.Info;
    }

    for (const page of pdfDoc.getPages()) {
      page.node.delete(PDFName.of('Thumb'));
      page.node.delete(PDFName.of('PieceInfo'));
      page.node.delete(PDFName.of('LastModified'));
      if (config.stripMetadata) {
        page.node.delete(PDFName.of('Metadata'));
      }
    }
  } catch {
    // Ignore minor catalog access issues
  }

  // 2. Collect all SMask and Mask refs so we don't treat masks as standalone RGB images
  const maskRefs = new Set<string>();
  const refKey = (ref: PDFRef) => `${ref.objectNumber}:${ref.generationNumber}`;
  for (const [, obj] of context.enumerateIndirectObjects()) {
    if (obj instanceof PDFRawStream) {
      const smask = obj.dict.get(PDFName.of('SMask'));
      if (smask instanceof PDFRef) maskRefs.add(refKey(smask));
      const mask = obj.dict.get(PDFName.of('Mask'));
      if (mask instanceof PDFRef) maskRefs.add(refKey(mask));
    }
  }

  let foundImageCount = 0;
  let optimizedImageCount = 0;
  const imageRecords: ImageOptimizationRecord[] = [];
  const errors: string[] = [];

  // 3. Inspect and optimize all indirect streams
  for (const [ref, obj] of context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream)) continue;

    const subtype = obj.dict.lookup(PDFName.of('Subtype'));
    const isImage = subtype === PDFName.of('Image');

    if (!isImage) {
      // Non-image stream: compress uncompressed streams or inefficient legacy filters
      const filters = getFilterNames(obj.dict);
      if (filters.length === 0 && obj.contents.byteLength > 96) {
        try {
          const flate = context.flateStream(obj.contents);
          if (flate.contents.byteLength + 24 < obj.contents.byteLength) {
            obj.dict.set(PDFName.of('Filter'), PDFName.of('FlateDecode'));
            obj.dict.set(PDFName.of('Length'), PDFNumber.of(flate.contents.byteLength));
            const updated = PDFRawStream.of(obj.dict, flate.contents);
            context.assign(ref, updated);
          }
        } catch {
          // Keep original stream
        }
      } else if (
        filters.length === 1 &&
        (filters[0] === '/ASCII85Decode' ||
          filters[0] === '/ASCIIHexDecode' ||
          filters[0] === '/LZWDecode' ||
          filters[0] === '/RunLengthDecode')
      ) {
        try {
          const decoded = decodePDFRawStream(obj).decode();
          const flate = context.flateStream(decoded);
          if (flate.contents.byteLength + 24 < obj.contents.byteLength) {
            obj.dict.set(PDFName.of('Filter'), PDFName.of('FlateDecode'));
            obj.dict.delete(PDFName.of('DecodeParms'));
            obj.dict.set(PDFName.of('Length'), PDFNumber.of(flate.contents.byteLength));
            context.assign(ref, PDFRawStream.of(obj.dict, flate.contents));
          }
        } catch {
          // Keep original stream
        }
      }
      continue;
    }

    // It's an Image XObject
    if (maskRefs.has(refKey(ref))) continue;
    const imageMask = obj.dict.lookup(PDFName.of('ImageMask')) || obj.dict.lookup(PDFName.of('IM'));
    if (imageMask === PDFBool.True) continue;

    foundImageCount++;

    const width = getNumberFromDict(obj.dict, 'Width', 'W');
    const height = getNumberFromDict(obj.dict, 'Height', 'H');
    const bpc = getNumberFromDict(obj.dict, 'BitsPerComponent', 'BPC') ?? 8;

    if (!width || !height || width < 24 || height < 24 || bpc !== 8) continue;
    if (obj.contents.byteLength < 1024) continue;

    // Calculate target dimensions preserving aspect ratio
    let targetW = width;
    let targetH = height;
    const maxSide = Math.max(width, height);
    if (maxSide > config.maxDimension) {
      const ratio = config.maxDimension / maxSide;
      targetW = Math.max(16, Math.round(width * ratio));
      targetH = Math.max(16, Math.round(height * ratio));
    }

    const filters = getFilterNames(obj.dict);
    const hasHardMask = obj.dict.has(PDFName.of('Mask'));
    if (hasHardMask) continue;

    const smaskRef = obj.dict.get(PDFName.of('SMask'));
    let smaskStream: PDFRawStream | null = null;
    if (smaskRef instanceof PDFRef) {
      const lookedUp = context.lookup(smaskRef);
      if (lookedUp instanceof PDFRawStream) {
        smaskStream = lookedUp;
      }
    }

    try {
      let newJpegBytes: Uint8Array | null = null;
      let smaskOpaque = false;
      let resizedSmaskPixels: Uint8Array | null = null;

      // Inspect SMask if present
      if (smaskStream) {
        try {
          let smaskBytes = decodePDFRawStream(smaskStream).decode();
          const smaskParms = smaskStream.dict.lookup(PDFName.of('DecodeParms'));
          if (smaskParms instanceof PDFDict) {
            const pred = getNumberFromDict(smaskParms, 'Predictor') ?? 1;
            if (pred >= 10) {
              const cols = getNumberFromDict(smaskParms, 'Columns') ?? width;
              smaskBytes = unfilterPngPredictor(smaskBytes, cols, 1, 8);
            }
          }
          if (smaskBytes.byteLength >= width * height) {
            let allOpaque = true;
            for (let i = 0; i < width * height; i++) {
              if (smaskBytes[i] < 252) {
                allOpaque = false;
                break;
              }
            }
            if (allOpaque) {
              smaskOpaque = true;
            } else {
              resizedSmaskPixels = resizeGrayPixels(smaskBytes, width, height, targetW, targetH);
            }
          } else {
            // Keep 1:1 dimensions if SMask cannot be resized
            targetW = width;
            targetH = height;
          }
        } catch {
          targetW = width;
          targetH = height;
        }
      }

      let newFlateBytes: Uint8Array | null = null;

      // Case A: DCTDecode (JPEG) stream
      if (
        (filters.length === 1 && filters[0] === '/DCTDecode') ||
        (filters.length === 2 && filters[0] === '/FlateDecode' && filters[1] === '/DCTDecode')
      ) {
        const rawJpeg =
          filters[0] === '/FlateDecode'
            ? new FlateDecodeHelper(obj).decode()
            : obj.contents;
        if (rawJpeg) {
          newJpegBytes = await recompressJpegBytes(rawJpeg, targetW, targetH, config.jpegQuality);
        }
      }
      // Case B: FlateDecode / LZWDecode / Uncompressed raw bitmap image
      else if (
        filters.length === 0 ||
        (filters.length === 1 &&
          (filters[0] === '/FlateDecode' ||
            filters[0] === '/LZWDecode' ||
            filters[0] === '/RunLengthDecode'))
      ) {
        const channels = detectColorChannels(pdfDoc, obj.dict);
        if (channels === 1 || channels === 3 || channels === 4) {
          let decoded = decodePDFRawStream(obj).decode();
          const decodeParms = obj.dict.lookup(PDFName.of('DecodeParms'));
          if (decodeParms instanceof PDFDict) {
            const predictor = getNumberFromDict(decodeParms, 'Predictor') ?? 1;
            if (predictor >= 10) {
              const cols = getNumberFromDict(decodeParms, 'Columns') ?? width;
              const colors = getNumberFromDict(decodeParms, 'Colors') ?? channels;
              decoded = unfilterPngPredictor(decoded, cols, colors, 8);
            }
          }

          const expectedLen = width * height * channels;
          if (decoded.byteLength >= expectedLen) {
            const rgb = new Uint8Array(width * height * 3);
            if (channels === 3) {
              rgb.set(decoded.subarray(0, expectedLen));
            } else if (channels === 1) {
              for (let i = 0, j = 0; i < width * height; i++, j += 3) {
                const v = decoded[i];
                rgb[j] = v;
                rgb[j + 1] = v;
                rgb[j + 2] = v;
              }
            } else if (channels === 4) {
              for (let i = 0, j = 0; i < expectedLen; i += 4, j += 3) {
                const c = decoded[i] / 255;
                const m = decoded[i + 1] / 255;
                const y = decoded[i + 2] / 255;
                const k = decoded[i + 3] / 255;
                rgb[j] = Math.round(255 * (1 - c) * (1 - k));
                rgb[j + 1] = Math.round(255 * (1 - m) * (1 - k));
                rgb[j + 2] = Math.round(255 * (1 - y) * (1 - k));
              }
            }

            newJpegBytes = await encodeRgbPixelsToJpeg(
              rgb,
              width,
              height,
              targetW,
              targetH,
              config.jpegQuality
            );

            // Also evaluate downscaled FlateDecode for synthetic/scan/diagram images
            if (targetW < width || targetH < height || filters[0] !== '/FlateDecode') {
              const resizedRgb = resizeRgbPixels(rgb, width, height, targetW, targetH);
              const flateCandidate = context.flateStream(resizedRgb);
              newFlateBytes = flateCandidate.contents;
            }
          }
        }
      }

      const useFlateInsteadOfJpeg =
        newFlateBytes !== null &&
        (!newJpegBytes || newFlateBytes.byteLength < newJpegBytes.byteLength);
      const bestStreamBytes = useFlateInsteadOfJpeg ? newFlateBytes : newJpegBytes;
      const bestFilterName = useFlateInsteadOfJpeg ? 'FlateDecode' : 'DCTDecode';

      if (bestStreamBytes && bestStreamBytes.byteLength > 0) {
        const oldBytesCount =
          obj.contents.byteLength +
          (smaskOpaque && smaskStream ? smaskStream.contents.byteLength : 0);

        // Only replace if strictly smaller by at least 2%
        if (bestStreamBytes.byteLength < oldBytesCount * 0.98) {
          obj.dict.set(PDFName.of('Type'), PDFName.of('XObject'));
          obj.dict.set(PDFName.of('Subtype'), PDFName.of('Image'));
          obj.dict.set(PDFName.of('Width'), PDFNumber.of(targetW));
          obj.dict.set(PDFName.of('Height'), PDFNumber.of(targetH));
          obj.dict.set(PDFName.of('ColorSpace'), PDFName.of('DeviceRGB'));
          obj.dict.set(PDFName.of('BitsPerComponent'), PDFNumber.of(8));
          obj.dict.set(PDFName.of('Filter'), PDFName.of(bestFilterName));
          obj.dict.set(PDFName.of('Length'), PDFNumber.of(bestStreamBytes.byteLength));
          obj.dict.delete(PDFName.of('DecodeParms'));
          obj.dict.delete(PDFName.of('DP'));
          obj.dict.delete(PDFName.of('Decode'));

          if (smaskOpaque) {
            obj.dict.delete(PDFName.of('SMask'));
          } else if (resizedSmaskPixels && smaskRef instanceof PDFRef) {
            const newSmask = context.flateStream(resizedSmaskPixels, {
              Type: 'XObject',
              Subtype: 'Image',
              Width: targetW,
              Height: targetH,
              BitsPerComponent: 8,
              ColorSpace: 'DeviceGray',
              Decode: [0, 1],
            });
            context.assign(smaskRef, newSmask);
          }

          context.assign(ref, PDFRawStream.of(obj.dict, bestStreamBytes));
          optimizedImageCount++;
          imageRecords.push({
            objectRef: refKey(ref),
            originalWidth: width,
            originalHeight: height,
            optimizedWidth: targetW,
            optimizedHeight: targetH,
            originalBytes: oldBytesCount,
            optimizedBytes: bestStreamBytes.byteLength,
            filterUsed: bestFilterName,
          });
        }
      }
    } catch (err: unknown) {
      // Keep original image XObject on any stream-specific error
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`Image ${refKey(ref)} (${width}x${height}): ${msg}`);
    }
  }

  // 4. Deduplicate identical streams and garbage-collect unreferenced objects
  deduplicateStreams(pdfDoc);
  garbageCollectUnusedObjects(pdfDoc);

  // 5. Save with both object-stream modes and pick the smaller output
  const [withObjStreams, withoutObjStreams] = await Promise.all([
    pdfDoc.save({ useObjectStreams: true, addDefaultPage: false }),
    pdfDoc.save({ useObjectStreams: false, addDefaultPage: false }),
  ]);

  const useObjStreamWinner = withObjStreams.byteLength <= withoutObjStreams.byteLength;
  const bestInPlace = useObjStreamWinner ? withObjStreams : withoutObjStreams;

  return {
    buffer: bestInPlace,
    foundImageCount,
    optimizedImageCount,
    imageRecords,
    errors,
    objectStreamMode: useObjStreamWinner ? 'ObjectStreams-Enabled' : 'Standard-XRef',
  };
}

class FlateDecodeHelper {
  constructor(private stream: PDFRawStream) {}
  decode(): Uint8Array | null {
    try {
      const tempDict = this.stream.dict.clone();
      tempDict.set(PDFName.of('Filter'), PDFName.of('FlateDecode'));
      return decodePDFRawStream(PDFRawStream.of(tempDict, this.stream.contents)).decode();
    } catch {
      return null;
    }
  }
}

/**
 * Pass 2 (Browser Fallback for Scanned / Complex Image PDFs):
 * When a PDF contains images using complex filters (e.g. JPXDecode, JBIG2, Indexed, CCITT)
 * that Pass 1 could not shrink significantly, renders pages via pdfjs-dist at level-appropriate
 * scale & JPEG quality while preserving exact page dimensions and page order.
 */
async function optimizeViaPageRendering(
  safeData: Uint8Array,
  config: LevelConfig
): Promise<Uint8Array | null> {
  if (typeof document === 'undefined') return null;

  let pdf: pdfjsLib.PDFDocumentProxy | null = null;
  try {
    const pdfBytes = await getSafePdfBytes(safeData);
    const loadingTask = createPdfLoadingTask(pdfBytes);
    pdf = await loadingTask.promise;
    const numPages = pdf.numPages;
    if (numPages === 0 || numPages > 150) return null;

    const newPdf = await PDFDocument.create();

    for (let pageNum = 1; pageNum <= numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const baseViewport = page.getViewport({ scale: 1.0 });
      const renderViewport = page.getViewport({ scale: config.pageScale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(renderViewport.width));
      canvas.height = Math.max(1, Math.floor(renderViewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({
        canvasContext: ctx,
        viewport: renderViewport,
        canvas: canvas as unknown as HTMLCanvasElement,
      }).promise;

      const jpgBytes = await canvasToJpegUint8Array(canvas, config.jpegQuality);
      const embeddedJpg = await newPdf.embedJpg(jpgBytes);

      const newPage = newPdf.addPage([baseViewport.width, baseViewport.height]);
      newPage.drawImage(embeddedJpg, {
        x: 0,
        y: 0,
        width: baseViewport.width,
        height: baseViewport.height,
      });
    }

    return await newPdf.save({ useObjectStreams: true });
  } catch {
    return null;
  } finally {
    cleanupPdfDocument(pdf);
  }
}

/**
 * Main PDF Compression Entry Point
 */
export async function compressPdfEngine(
  buffer: ArrayBuffer | Uint8Array,
  level: CompressionLevel = 'recommended'
): Promise<CompressResult> {
  const startTime = performance.now();

  const safeData =
    buffer instanceof Uint8Array
      ? safeCloneUint8Array(buffer)
      : new Uint8Array(safeCloneArrayBuffer(buffer));

  const originalSize = safeData.byteLength;
  if (originalSize === 0) {
    throw new Error('Cannot compress an empty file (0 bytes).');
  }

  const inputValidation = await validatePdfBytes(safeData);
  if (!inputValidation.valid) {
    throw new Error(inputValidation.error || 'Invalid or corrupted PDF file.');
  }
  const expectedPages = inputValidation.pageCount || 1;
  const config = LEVEL_CONFIGS[level] || LEVEL_CONFIGS.recommended;

  // Pass 1: In-place image recompression, stream Flate compression, deduplication & GC
  const pass1 = await optimizePdfInPlace(safeData, config);
  let bestCandidate = pass1.buffer;
  let compressionMethod = `In-Place XObject & Stream Optimizer (${pass1.objectStreamMode}, Level: ${level})`;

  // Pass 2: If the PDF has images (or very high byte density per page) and Pass 1 achieved < 12% savings,
  // try page-level visual optimization in browser environments.
  const pass1SavedRatio = (originalSize - bestCandidate.byteLength) / originalSize;
  const avgBytesPerPage = originalSize / expectedPages;

  if (
    pass1SavedRatio < 0.12 &&
    (pass1.foundImageCount > 0 || avgBytesPerPage > 90 * 1024)
  ) {
    const pass2Candidate = await optimizeViaPageRendering(safeData, config);
    if (
      pass2Candidate &&
      pass2Candidate.byteLength < bestCandidate.byteLength &&
      pass2Candidate.byteLength < originalSize * 0.95
    ) {
      const v2 = await validatePdfBytes(pass2Candidate);
      if (v2.valid && v2.pageCount === expectedPages) {
        bestCandidate = pass2Candidate;
        compressionMethod = `Page Visual Rasterization Fallback (Scale: ${config.pageScale}x, Quality: ${Math.round(config.jpegQuality * 100)}%)`;
      }
    }
  }

  // Validate final output candidate
  const finalValidation = await validatePdfBytes(bestCandidate);
  if (!finalValidation.valid || finalValidation.pageCount !== expectedPages) {
    throw new Error('Generated PDF failed integrity validation.');
  }

  const outputSize = bestCandidate.byteLength;
  const processingDurationMs = Math.max(1, Math.round(performance.now() - startTime));

  const diagnostics: CompressionDiagnostics = {
    originalSizeBytes: originalSize,
    outputSizeBytes: outputSize,
    compressionMethod,
    imagesDetected: pass1.foundImageCount,
    imagesRecompressed: pass1.optimizedImageCount,
    imageDimensions: pass1.imageRecords,
    compressionErrors: pass1.errors,
    processingDurationMs,
  };

  console.info('[PDFCompressor Diagnostics]', {
    originalFileSizeBytes: diagnostics.originalSizeBytes,
    outputFileSizeBytes: diagnostics.outputSizeBytes,
    bytesDifference: originalSize - outputSize,
    compressionMethodUsed: diagnostics.compressionMethod,
    imagesDetected: diagnostics.imagesDetected,
    imagesRecompressed: diagnostics.imagesRecompressed,
    imageDimensionsBeforeAndAfter: diagnostics.imageDimensions.map(
      (img) =>
        `Obj ${img.objectRef}: ${img.originalWidth}x${img.originalHeight} (${img.originalBytes} B) -> ${img.optimizedWidth}x${img.optimizedHeight} (${img.optimizedBytes} B, ${img.filterUsed})`
    ),
    compressionErrors: diagnostics.compressionErrors,
    processingDurationMs: `${diagnostics.processingDurationMs} ms`,
  });

  if (outputSize < originalSize) {
    const bytesSaved = originalSize - outputSize;
    const rawPct = (bytesSaved / originalSize) * 100;
    const percentageReduced =
      rawPct >= 10
        ? Math.round(rawPct * 10) / 10
        : Math.max(0.1, Math.round(rawPct * 100) / 100);

    return {
      outputBuffer: bestCandidate,
      originalSize,
      outputSize,
      bytesSaved,
      percentageReduced,
      alreadyOptimized: false,
      message: `Successfully reduced file size by ${percentageReduced}% (${formatBytes(bytesSaved)} / ${bytesSaved.toLocaleString()} bytes saved).`,
      diagnostics,
    };
  }

  const isLarger = outputSize > originalSize;
  return {
    outputBuffer: bestCandidate,
    originalSize,
    outputSize,
    bytesSaved: 0,
    percentageReduced: 0,
    alreadyOptimized: true,
    message: isLarger
      ? `This PDF is already tightly optimized. Rewriting streams increased file size by ${(outputSize - originalSize).toLocaleString()} bytes; keep your original file.`
      : 'This PDF is already optimized. Further compression could not reduce its size (0 bytes saved).',
    diagnostics,
  };
}
