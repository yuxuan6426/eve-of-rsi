import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const TRACKS_DIR = join(import.meta.dirname, '..', 'tracks');
const TRACK_IDS = ['stem-physics', 'pedagogy-essay'];

export function listTracks() {
  return TRACK_IDS.map(id => loadTrack(id));
}

export function loadTrack(trackId) {
  if (!TRACK_IDS.includes(trackId)) {
    throw new Error(`Unsupported track: ${trackId}. Expected one of: ${TRACK_IDS.join(', ')}`);
  }
  const p = join(TRACKS_DIR, `${trackId}.json`);
  return JSON.parse(readFileSync(p, 'utf8'));
}

export function inferTrackFromSignals({ courseTitle = '', fileNames = [] } = {}) {
  const blob = `${courseTitle} ${fileNames.join(' ')}`;
  const pedagogyHits = (blob.match(/课标|课程标准|教学设计|教案|教法|教材分析|说课|评课|核心素养|学科教学/g) || []).length;
  const stemHits = (blob.match(/量子|电磁|光学|力学|热学|统计物理|电动力学|数理方法|公式|推导|微积分|方程/g) || []).length;
  if (pedagogyHits > 0 && pedagogyHits >= stemHits) {
    return { track: 'pedagogy-essay', reason: `检测到课标/教学设计信号 (${pedagogyHits})` };
  }
  return { track: 'stem-physics', reason: stemHits > 0 ? `检测到数理物理课程信号 (${stemHits})` : '默认数理推导与配图赛道' };
}

export function mapPriority(rawTier, teacherFocus = false) {
  if (rawTier === 'S' || rawTier === 'core' || rawTier === '核心必考') {
    return { priority: '核心必考', colorHint: 'red', colorZh: '红' };
  }
  if (rawTier === 'A' || rawTier === 'high' || rawTier === '高频重点' || teacherFocus) {
    return { priority: '高频重点', colorHint: 'blue', colorZh: '蓝' };
  }
  return { priority: '常规补充', colorHint: 'black', colorZh: '黑' };
}
