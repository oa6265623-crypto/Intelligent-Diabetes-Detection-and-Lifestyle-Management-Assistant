#!/usr/bin/env node
/**
 * Official CDC NHANES Real Clinical Lab Dataset Fetcher & SAS XPT (TS-140) Parser
 *
 * Downloads official US CDC NHANES cycles directly from https://wwwn.cdc.gov/:
 *   - 2015-2016 Cycle (DEMO_I, BMX_I, BPX_I, GLU_I, GHB_I, DIQ_I)
 *   - 2017-2020 Pre-Pandemic Cycle (P_DEMO, P_BMX, P_BPXO, P_GLU, P_GHB, P_DIQ)
 *
 * Merges strictly by participant SEQN, retains only complete clinical records across
 * (age, bmi, systolic_bp, fasting_glucose, hba1c, outcome) with zero synthetic data,
 * and writes clean standardized CSV files into data/.
 *
 * Clinical Outcome Definition (CDC / ADA Standard):
 *   outcome = 1 if physician-diagnosed diabetes (DIQ010 == 1) OR HbA1c >= 6.5% OR Fasting Plasma Glucose >= 126 mg/dL
 *   outcome = 0 otherwise (requires valid DIQ010 in {1, 2, 3} or valid lab markers)
 */

import fs from 'fs';
import path from 'path';

const DATA_DIR = path.resolve(process.cwd(), 'data');

/**
 * Decode IBM System/360 8-byte floating-point number (SAS XPORT V5 format)
 */
function decodeIbmFloat(buf, offset) {
  const b0 = buf[offset];
  const b1 = buf[offset + 1];
  const b2 = buf[offset + 2];
  const b3 = buf[offset + 3];
  const b4 = buf[offset + 4];
  const b5 = buf[offset + 5];
  const b6 = buf[offset + 6];
  const b7 = buf[offset + 7];

  // Check SAS missing values: bytes 1..7 are all 0 and byte 0 is '.', '_', or 'A'-'Z'
  if (b1 === 0 && b2 === 0 && b3 === 0 && b4 === 0 && b5 === 0 && b6 === 0 && b7 === 0) {
    if (b0 === 0) return 0; // Exact 0.0
    if (b0 === 0x2e || b0 === 0x5f || (b0 >= 0x41 && b0 <= 0x5a)) {
      return Number.NaN; // SAS missing (., ._, .A-.Z)
    }
  }

  const sign = (b0 & 0x80) ? -1 : 1;
  const exponent = (b0 & 0x7f) - 64;

  // 56-bit mantissa as fraction in [1/16, 1)
  const hi = (b1 * 65536) + (b2 * 256) + b3; // 24 bits
  const lo = ((b4 * 16777216) + (b5 * 65536) + (b6 * 256) + b7); // 32 bits
  const mantissa = (hi * 4294967296 + lo) / 72057594037927936; // / 2^56

  if (mantissa === 0) return 0;
  return sign * mantissa * Math.pow(16, exponent);
}

/**
 * Pure Node.js SAS Transport V5 (.xpt) parser (TS-140 specification)
 */
function parseSasXpt(buffer, wantedCols) {
  const wanted = new Set(wantedCols.map(c => c.toUpperCase()));
  const text = buffer.toString('ascii');

  // Locate NAMESTR header record
  const namestrHeaderMarker = 'HEADER RECORD*******NAMESTR HEADER RECORD!!!!!!!';
  const namestrHeaderIdx = text.indexOf(namestrHeaderMarker);
  if (namestrHeaderIdx === -1) {
    throw new Error('Invalid SAS XPT file: NAMESTR header not found');
  }

  // Number of variables is encoded at bytes 54..58 of the 80-byte NAMESTR header record
  const nVarsStr = text.slice(namestrHeaderIdx + 54, namestrHeaderIdx + 58).trim();
  const nVars = parseInt(nVarsStr, 10);
  if (!Number.isFinite(nVars) || nVars <= 0) {
    throw new Error(`Invalid SAS XPT variable count: "${nVarsStr}"`);
  }

  const namestrStart = namestrHeaderIdx + 80;
  const fields = [];
  let rowLength = 0;

  for (let i = 0; i < nVars; i++) {
    const off = namestrStart + i * 140;
    const ntype = buffer.readInt16BE(off); // 1 = numeric, 2 = char
    const nlng = buffer.readInt16BE(off + 4);
    const nname = buffer.toString('ascii', off + 8, off + 16).trim().toUpperCase();
    const npos = rowLength;
    rowLength += nlng;
    if (wanted.has(nname)) {
      fields.push({ name: nname, type: ntype, len: nlng, pos: npos });
    }
  }

  // Locate OBS header record (starts on an 80-byte boundary after NAMESTR records)
  const obsHeaderMarker = 'HEADER RECORD*******OBS     HEADER RECORD!!!!!!!';
  const obsHeaderIdx = text.indexOf(obsHeaderMarker, namestrStart + nVars * 140);
  if (obsHeaderIdx === -1) {
    throw new Error('Invalid SAS XPT file: OBS header not found');
  }

  const obsStart = obsHeaderIdx + 80;
  const rows = [];
  for (let pos = obsStart; pos + rowLength <= buffer.length; pos += rowLength) {
    // Check if trailing padding (all ASCII spaces 0x20)
    let allSpaces = true;
    for (let k = 0; k < Math.min(rowLength, 16); k++) {
      if (buffer[pos + k] !== 0x20) {
        allSpaces = false;
        break;
      }
    }
    if (allSpaces) break;

    const row = {};
    for (const f of fields) {
      if (f.type === 1 && f.len === 8) {
        row[f.name] = decodeIbmFloat(buffer, pos + f.pos);
      } else if (f.type === 2) {
        row[f.name] = buffer.toString('ascii', pos + f.pos, pos + f.pos + f.len).trim();
      } else {
        // Short numeric (4-byte or non-8-byte IBM float, rare in NHANES)
        const padded = Buffer.alloc(8, 0);
        buffer.copy(padded, 0, pos + f.pos, pos + f.pos + Math.min(8, f.len));
        row[f.name] = decodeIbmFloat(padded, 0);
      }
    }
    rows.push(row);
  }
  return rows;
}

async function fetchXpt(url, wantedCols) {
  console.log(`  Fetching ${url} ...`);
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${url}`);
  }
  const ab = await res.arrayBuffer();
  const buf = Buffer.from(ab);
  const rows = parseSasXpt(buf, wantedCols);
  console.log(`    -> parsed ${rows.length} rows`);
  return rows;
}

function indexBySeqn(rows) {
  const map = new Map();
  for (const r of rows) {
    const seqn = r.SEQN;
    if (Number.isFinite(seqn)) {
      map.set(Math.round(seqn), r);
    }
  }
  return map;
}

function meanValid(vals) {
  const valid = vals.filter(v => Number.isFinite(v) && v >= 50 && v <= 260);
  if (valid.length === 0) return Number.NaN;
  return valid.reduce((a, b) => a + b, 0) / valid.length;
}

async function buildNhanesCycle(config) {
  console.log(`\n=== Building ${config.label} ===`);
  const [demoRows, bmxRows, bpxRows, gluRows, ghbRows, diqRows] = await Promise.all([
    fetchXpt(config.urls.demo, ['SEQN', 'RIDAGEYR']),
    fetchXpt(config.urls.bmx, ['SEQN', 'BMXBMI']),
    fetchXpt(config.urls.bpx, ['SEQN', ...config.bpCols]),
    fetchXpt(config.urls.glu, ['SEQN', 'LBXGLU']),
    fetchXpt(config.urls.ghb, ['SEQN', 'LBXGH']),
    fetchXpt(config.urls.diq, ['SEQN', 'DIQ010'])
  ]);

  const demoMap = indexBySeqn(demoRows);
  const bmxMap = indexBySeqn(bmxRows);
  const bpxMap = indexBySeqn(bpxRows);
  const ghbMap = indexBySeqn(ghbRows);
  const diqMap = indexBySeqn(diqRows);

  const outputLines = ['SEQN,age,bmi,systolic_bp,fasting_glucose,hba1c,diq010,outcome'];
  let posCount = 0;
  let negCount = 0;

  // Iterate over fasting glucose subsample (morning fasting exam) so every row has real measured fasting glucose
  for (const glu of gluRows) {
    if (!Number.isFinite(glu.SEQN) || !Number.isFinite(glu.LBXGLU)) continue;
    const seqn = Math.round(glu.SEQN);
    const demo = demoMap.get(seqn);
    const bmx = bmxMap.get(seqn);
    const bpx = bpxMap.get(seqn);
    const ghb = ghbMap.get(seqn);
    const diq = diqMap.get(seqn);
    if (!demo || !bmx || !bpx || !ghb || !diq) continue;

    const age = demo.RIDAGEYR;
    const bmi = bmx.BMXBMI;
    const systolic = meanValid(config.bpCols.map(c => bpx[c]));
    const fg = glu.LBXGLU;
    const hba1c = ghb.LBXGH;
    const diq010 = diq.DIQ010; // 1=Yes, 2=No, 3=Borderline

    if (
      !Number.isFinite(age) || age < 12 || age > 120 ||
      !Number.isFinite(bmi) || bmi < 10 || bmi > 100 ||
      !Number.isFinite(systolic) ||
      !Number.isFinite(fg) || fg < 35 || fg > 600 ||
      !Number.isFinite(hba1c) || hba1c < 3 || hba1c > 20 ||
      !Number.isFinite(diq010) || ![1, 2, 3].includes(Math.round(diq010))
    ) {
      continue;
    }

    // Standard CDC/ADA Clinical Diabetes Case Definition:
    // Diagnosed diabetes (DIQ010 === 1) OR Undiagnosed lab-confirmed diabetes (HbA1c >= 6.5% OR FPG >= 126 mg/dL)
    const outcome = (Math.round(diq010) === 1 || hba1c >= 6.5 || fg >= 126) ? 1 : 0;
    if (outcome === 1) posCount++;
    else negCount++;

    outputLines.push(
      `${seqn},${Number(age.toFixed(1))},${Number(bmi.toFixed(2))},${Number(systolic.toFixed(1))},${Number(fg.toFixed(1))},${Number(hba1c.toFixed(2))},${Math.round(diq010)},${outcome}`
    );
  }

  const outPath = path.resolve(DATA_DIR, config.outputFile);
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(outPath, outputLines.join('\n') + '\n', 'utf-8');
  const total = posCount + negCount;
  console.log(
    `[+] Saved ${config.outputFile}: ${total} complete real clinical rows (Pos=${posCount} [${((posCount / total) * 100).toFixed(1)}%], Neg=${negCount})`
  );
  return { file: config.outputFile, total, posCount, negCount };
}

async function main() {
  const cycles = [
    {
      label: 'CDC NHANES 2011-2012 Clinical Lab Cohort',
      outputFile: 'cdc_nhanes_2011_2012_diabetes.csv',
      bpCols: ['BPXSY1', 'BPXSY2', 'BPXSY3', 'BPXSY4'],
      urls: {
        demo: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2011/DataFiles/DEMO_G.xpt',
        bmx: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2011/DataFiles/BMX_G.xpt',
        bpx: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2011/DataFiles/BPX_G.xpt',
        glu: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2011/DataFiles/GLU_G.xpt',
        ghb: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2011/DataFiles/GHB_G.xpt',
        diq: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2011/DataFiles/DIQ_G.xpt'
      }
    },
    {
      label: 'CDC NHANES 2013-2014 Clinical Lab Cohort',
      outputFile: 'cdc_nhanes_2013_2014_diabetes.csv',
      bpCols: ['BPXSY1', 'BPXSY2', 'BPXSY3', 'BPXSY4'],
      urls: {
        demo: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2013/DataFiles/DEMO_H.xpt',
        bmx: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2013/DataFiles/BMX_H.xpt',
        bpx: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2013/DataFiles/BPX_H.xpt',
        glu: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2013/DataFiles/GLU_H.xpt',
        ghb: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2013/DataFiles/GHB_H.xpt',
        diq: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2013/DataFiles/DIQ_H.xpt'
      }
    },
    {
      label: 'CDC NHANES 2015-2016 Clinical Lab Cohort',
      outputFile: 'cdc_nhanes_2015_2016_diabetes.csv',
      bpCols: ['BPXSY1', 'BPXSY2', 'BPXSY3', 'BPXSY4'],
      urls: {
        demo: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2015/DataFiles/DEMO_I.xpt',
        bmx: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2015/DataFiles/BMX_I.xpt',
        bpx: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2015/DataFiles/BPX_I.xpt',
        glu: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2015/DataFiles/GLU_I.xpt',
        ghb: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2015/DataFiles/GHB_I.xpt',
        diq: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2015/DataFiles/DIQ_I.xpt'
      }
    },
    {
      label: 'CDC NHANES 2017-2020 Pre-Pandemic Clinical Lab Cohort',
      outputFile: 'cdc_nhanes_2017_2020_diabetes.csv',
      bpCols: ['BPXOSY1', 'BPXOSY2', 'BPXOSY3'],
      urls: {
        demo: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2017/DataFiles/P_DEMO.xpt',
        bmx: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2017/DataFiles/P_BMX.xpt',
        bpx: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2017/DataFiles/P_BPXO.xpt',
        glu: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2017/DataFiles/P_GLU.xpt',
        ghb: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2017/DataFiles/P_GHB.xpt',
        diq: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2017/DataFiles/P_DIQ.xpt'
      }
    },
    {
      label: 'CDC NHANES 2021-2023 Clinical Lab Cohort',
      outputFile: 'cdc_nhanes_2021_2023_diabetes.csv',
      bpCols: ['BPXOSY1', 'BPXOSY2', 'BPXOSY3'],
      urls: {
        demo: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2021/DataFiles/DEMO_L.xpt',
        bmx: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2021/DataFiles/BMX_L.xpt',
        bpx: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2021/DataFiles/BPXO_L.xpt',
        glu: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2021/DataFiles/GLU_L.xpt',
        ghb: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2021/DataFiles/GHB_L.xpt',
        diq: 'https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2021/DataFiles/DIQ_L.xpt'
      }
    }
  ];

  for (const cycle of cycles) {
    await buildNhanesCycle(cycle);
  }
}

main().catch(err => {
  console.error('Failed to fetch NHANES cycles:', err);
  process.exit(1);
});
