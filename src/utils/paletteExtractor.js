// src/utils/paletteExtractor.js
// Lightweight, zero-dependency client-side palette extractor that derives a
// harmonious Ghibli-style pastel theme ({ primary, bg, text }) from any image.

function rgbToHsl(r, g, b) {
    const rn = r / 255;
    const gn = g / 255;
    const bn = b / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    const l = (max + min) / 2;

    if (max === min) {
        return { h: 0, s: 0, l };
    }

    const d = max - min;
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h;

    if (max === rn) {
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
    } else if (max === gn) {
        h = (bn - rn) / d + 2;
    } else {
        h = (rn - gn) / d + 4;
    }

    return { h: (h / 6) * 360, s, l };
}

function hslToHex(h, s, l) {
    const hue = ((h % 360) + 360) % 360;
    const sat = Math.max(0, Math.min(1, s));
    const light = Math.max(0, Math.min(1, l));

    const c = (1 - Math.abs(2 * light - 1)) * sat;
    const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
    const m = light - c / 2;

    let r;
    let g;
    let b;

    if (hue < 60) {
        r = c; g = x; b = 0;
    } else if (hue < 120) {
        r = x; g = c; b = 0;
    } else if (hue < 180) {
        r = 0; g = c; b = x;
    } else if (hue < 240) {
        r = 0; g = x; b = c;
    } else if (hue < 300) {
        r = x; g = 0; b = c;
    } else {
        r = c; g = 0; b = x;
    }

    const toHex = (v) =>
        Math.round((v + m) * 255)
            .toString(16)
            .padStart(2, '0');

    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function circularHueDistance(h1, h2) {
    const diff = Math.abs(h1 - h2) % 360;
    return diff > 180 ? 360 - diff : diff;
}

/**
 * Extract a harmonious Ghibli-style pastel palette from an image data URL.
 * Uses 24 perceptual hue buckets with log-weighted saturation scoring so even
 * a 2% accent region (e.g., a warm lantern or ribbon) is surfaced cleanly.
 *
 * @param {string} imageSrc - Data URL or same-origin image URL
 * @returns {Promise<{ primary: string, bg: string, text: string }>}
 */
export function extractGhibliPalette(imageSrc) {
    return new Promise((resolve, reject) => {
        if (!imageSrc) {
            reject(new Error('No image source provided.'));
            return;
        }

        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onerror = () => reject(new Error('Could not decode image for palette extraction.'));
        img.onload = () => {
            try {
                const size = 64;
                const canvas = document.createElement('canvas');
                canvas.width = size;
                canvas.height = size;
                const ctx = canvas.getContext('2d', { willReadFrequently: true });
                ctx.drawImage(img, 0, 0, size, size);

                const { data } = ctx.getImageData(0, 0, size, size);
                const BIN_COUNT = 24;
                const bins = Array.from({ length: BIN_COUNT }, () => ({
                    count: 0,
                    hueSin: 0,
                    hueCos: 0,
                    satSum: 0,
                    lightSum: 0,
                }));

                let totalLight = 0;
                let totalPixels = 0;

                for (let i = 0; i < data.length; i += 4) {
                    const alpha = data[i + 3];
                    if (alpha < 128) continue;

                    const { h, s, l } = rgbToHsl(data[i], data[i + 1], data[i + 2]);
                    totalLight += l;
                    totalPixels += 1;

                    // Skip near-achromatic pixels for hue bucketing
                    if (s < 0.08 || l < 0.05 || l > 0.96) continue;

                    const idx = Math.floor((h / 360) * BIN_COUNT) % BIN_COUNT;
                    const rad = (h * Math.PI) / 180;
                    const bin = bins[idx];
                    bin.count += 1;
                    bin.hueSin += Math.sin(rad);
                    bin.hueCos += Math.cos(rad);
                    bin.satSum += s;
                    bin.lightSum += l;
                }

                const avgLight = totalPixels > 0 ? totalLight / totalPixels : 0.3;
                const isLightScene = avgLight >= 0.56;

                // 1. Dominant atmospheric hue (weighted by pixel count + mild saturation presence)
                let bgBin = null;
                let bgBestScore = -1;
                const enrichedBins = bins
                    .filter((b) => b.count >= 4)
                    .map((b) => {
                        const meanHue =
                            ((Math.atan2(b.hueSin, b.hueCos) * 180) / Math.PI + 360) % 360;
                        const meanSat = b.satSum / b.count;
                        const meanLight = b.lightSum / b.count;
                        return { ...b, meanHue, meanSat, meanLight };
                    });

                for (const b of enrichedBins) {
                    const domScore = b.count * (0.4 + b.meanSat);
                    if (domScore > bgBestScore) {
                        bgBestScore = domScore;
                        bgBin = b;
                    }
                }

                // Fallback calm sage-blue Ghibli hue for purely monochrome photos
                const bgHue = bgBin ? bgBin.meanHue : 205;

                // 2. Impactful accent hue: log2(count) lets a vivid 2% detail beat a 60% sky
                let accentBin = null;
                let accentBestScore = -1;

                for (const b of enrichedBins) {
                    const midLightWeight = 1 - Math.abs(2 * b.meanLight - 1);
                    const hueDist = circularHueDistance(b.meanHue, bgHue);
                    // Reward harmonious separation (35°–165° away from background hue)
                    const separationBonus =
                        hueDist >= 35 && hueDist <= 165
                            ? 1.55
                            : hueDist >= 20
                              ? 1.15
                              : 0.7;

                    const impactScore =
                        b.meanSat *
                        b.meanSat *
                        (0.35 + midLightWeight * midLightWeight) *
                        Math.log2(1 + b.count) *
                        separationBonus;

                    if (impactScore > accentBestScore) {
                        accentBestScore = impactScore;
                        accentBin = b;
                    }
                }

                // If image is nearly monochromatic, choose a gentle Ghibli analogous/split accent
                const accentHue =
                    accentBin && accentBin.meanSat >= 0.16
                        ? accentBin.meanHue
                        : (bgHue + 38) % 360;

                // 3. Tune all 3 colors into Ghibli pastel harmony with guaranteed legibility:
                //    - Dark scene: deep twilight tint bg + soft cream ink text + lush watercolor accent
                //    - Light scene: soft warm parchment pastel bg + deep slate ink text + dreamy pastel accent
                if (isLightScene) {
                    const bg = hslToHex(bgHue, 0.26, 0.93);
                    const text = hslToHex(bgHue, 0.22, 0.16);
                    const primary = hslToHex(accentHue, 0.58, 0.72);
                    resolve({ primary, bg, text });
                } else {
                    const bg = hslToHex(bgHue, 0.22, 0.11);
                    const text = hslToHex(bgHue, 0.16, 0.94);
                    const primary = hslToHex(accentHue, 0.56, 0.48);
                    resolve({ primary, bg, text });
                }
            } catch (err) {
                reject(err);
            }
        };
        img.src = imageSrc;
    });
}
