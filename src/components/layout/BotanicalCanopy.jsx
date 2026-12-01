// src/components/layout/BotanicalCanopy.jsx
import Box from '@mui/material/Box';

const LEAF_PATH =
    'M 0 0 C -11 4 -22 -6 -18 -22 C -14 -36 -4 -48 0 -56 C 4 -48 14 -36 18 -22 C 22 -6 11 4 0 0 Z';

function PothosVine({
    x,
    yStart = -8,
    scale = 1,
    length = 190,
    leaves = 9,
    flip = 1,
    duration = 5.2,
    delay = 0,
    opacity = 1,
    depth = 'front',
}) {
    const tipX = 6 * flip;
    const tipY = length;
    const upperStem = `M 0 ${yStart} Q ${10 * flip} ${length * 0.28} ${-4 * flip} ${length * 0.56}`;
    const lowerStem = `M ${-4 * flip} ${length * 0.56} Q ${-10 * flip} ${length * 0.78} ${tipX} ${tipY}`;

    const leafNodes = Array.from({ length: leaves }).map((_, idx) => {
        const u = (idx + 0.45) / (leaves + 0.35);
        const y = u * (length * 0.94);
        const xOff = Math.sin(u * Math.PI * 1.35) * 9 * flip;
        const side = idx % 2 === 0 ? 1 : -1;
        const s = (0.66 - u * 0.24 + (idx % 3) * 0.06) * scale;
        const rot = side * (28 + (idx % 3) * 14);
        const fillId =
            depth === 'back'
                ? idx % 2 === 0
                    ? 'url(#billuLeafDeep)'
                    : 'url(#billuLeafMid)'
                : idx % 3 === 0
                  ? 'url(#billuLeafBright)'
                  : idx % 3 === 1
                    ? 'url(#billuLeafMid)'
                    : 'url(#billuLeafDeep)';
        return { xOff, y, s, rot, fillId, idx };
    });

    const tipScale = 0.34 * scale;

    return (
        <g transform={`translate(${x}, 0)`} style={{ opacity }}>
            <g
                style={{
                    transformOrigin: '0px 0px',
                    animation: `billuCanopySway ${duration}s ease-in-out ${delay}s infinite alternate`,
                }}
            >
                <path
                    d={upperStem}
                    fill="none"
                    style={{
                        stroke:
                            depth === 'back'
                                ? 'color-mix(in srgb, var(--color-primary) 36%, var(--color-bg))'
                                : 'color-mix(in srgb, var(--color-primary) 58%, var(--color-bg))',
                    }}
                    strokeWidth={2.2 * scale}
                    strokeLinecap="round"
                />
                <path
                    d={lowerStem}
                    fill="none"
                    style={{
                        stroke:
                            depth === 'back'
                                ? 'color-mix(in srgb, var(--color-primary) 46%, var(--color-bg))'
                                : 'color-mix(in srgb, var(--color-primary) 68%, var(--color-text) 14%)',
                    }}
                    strokeWidth={1.2 * scale}
                    strokeLinecap="round"
                />

                {leafNodes.map((l) => (
                    <g
                        key={l.idx}
                        transform={`translate(${l.xOff}, ${l.y}) rotate(${l.rot}) scale(${l.s}, ${-l.s})`}
                    >
                        <path
                            d={LEAF_PATH}
                            fill={l.fillId}
                            style={{ stroke: 'color-mix(in srgb, var(--color-bg) 82%, #000000)' }}
                            strokeWidth="1.2"
                            strokeOpacity="0.45"
                        />
                        <path
                            d="M 0 -4 Q 0 -28 0 -50"
                            fill="none"
                            style={{ stroke: 'var(--color-text)' }}
                            strokeWidth="1.4"
                            strokeOpacity={depth === 'back' ? 0.18 : 0.38}
                            strokeLinecap="round"
                        />
                    </g>
                ))}

                {/* Tapered vine tip: delicate young leaf + tiny unfurling bud */}
                <g
                    transform={`translate(${tipX}, ${tipY}) rotate(${flip * 14}) scale(${tipScale}, ${-tipScale})`}
                >
                    <path
                        d={LEAF_PATH}
                        fill={depth === 'back' ? 'url(#billuLeafMid)' : 'url(#billuLeafBright)'}
                        style={{ stroke: 'color-mix(in srgb, var(--color-bg) 82%, #000000)' }}
                        strokeWidth="1.4"
                        strokeOpacity="0.42"
                    />
                </g>
                <ellipse
                    cx={tipX + flip * 3.5 * scale}
                    cy={tipY + 11 * scale}
                    rx={2.1 * scale}
                    ry={4.8 * scale}
                    transform={`rotate(${-flip * 18} ${tipX + flip * 3.5 * scale} ${tipY + 11 * scale})`}
                    style={{
                        fill:
                            depth === 'back'
                                ? 'color-mix(in srgb, var(--color-primary) 54%, var(--color-bg))'
                                : 'color-mix(in srgb, var(--color-primary) 62%, var(--color-text) 38%)',
                    }}
                    opacity="0.86"
                />
            </g>
        </g>
    );
}

/**
 * Desktop horizontal garland money-plant vine connecting the left and right curtains
 * so the wide desktop hero feels lush, unified, and greenhouse-framed from edge to edge.
 */
function HorizontalGarland({ width = 1200 }) {
    const leafCount = 26;
    const leaves = Array.from({ length: leafCount }).map((_, idx) => {
        const u = (idx + 0.5) / leafCount;
        const x = u * width;
        // Gentle natural catenary sag across the top edge (deeper near edges, softly arched at center)
        const sag = 10 + Math.sin(u * Math.PI) * 14 + Math.sin(u * Math.PI * 3) * 4;
        const side = idx % 2 === 0 ? 1 : -1;
        const s = 0.52 + (idx % 3) * 0.08;
        const rot = side * (22 + (idx % 3) * 14);
        const fillId =
            idx % 3 === 0
                ? 'url(#billuLeafBright)'
                : idx % 3 === 1
                  ? 'url(#billuLeafMid)'
                  : 'url(#billuLeafDeep)';
        return { x, y: sag, s, rot, fillId, idx };
    });

    return (
        <g
            style={{
                transformOrigin: `${width / 2}px 0px`,
                animation: 'billuGarlandBreath 6.4s ease-in-out infinite alternate',
            }}
        >
            {/* Primary & secondary intertwined horizontal stems */}
            <path
                d={`M -10 8 Q ${width * 0.25} 26 ${width * 0.5} 18 T ${width + 10} 8`}
                fill="none"
                style={{ stroke: 'color-mix(in srgb, var(--color-primary) 50%, var(--color-bg))' }}
                strokeWidth="3.2"
                strokeLinecap="round"
            />
            <path
                d={`M -10 14 Q ${width * 0.3} 6 ${width * 0.52} 24 T ${width + 10} 14`}
                fill="none"
                style={{ stroke: 'color-mix(in srgb, var(--color-primary) 64%, var(--color-text) 16%)' }}
                strokeWidth="1.9"
                strokeLinecap="round"
                opacity="0.85"
            />

            {leaves.map((l) => (
                <g
                    key={l.idx}
                    transform={`translate(${l.x}, ${l.y}) rotate(${l.rot}) scale(${l.s}, ${-l.s})`}
                >
                    <path
                        d={LEAF_PATH}
                        fill={l.fillId}
                        style={{ stroke: 'color-mix(in srgb, var(--color-bg) 82%, #000000)' }}
                        strokeWidth="1.2"
                        strokeOpacity="0.44"
                    />
                    <path
                        d="M 0 -4 Q 0 -28 0 -48"
                        fill="none"
                        style={{ stroke: 'var(--color-text)' }}
                        strokeWidth="1.4"
                        strokeOpacity="0.34"
                        strokeLinecap="round"
                    />
                </g>
            ))}
        </g>
    );
}

/**
 * Balanced, lush hanging wisteria-like flower raceme:
 * Dense multi-petal blossoms at the top base tapering gracefully into a soft pointed apex bud.
 * Integrates all 3 theme colors (--color-primary, --color-text, --color-bg).
 */
function FlowerRaceme({ x, length = 148, tiers = 10, scale = 0.92, flip = 1, duration = 4.7, delay = 0 }) {
    const stemCurve = `M 0 -6 Q ${7 * flip} ${length * 0.45} ${-3 * flip} ${length}`;
    const blossoms = [];

    for (let t = 0; t < tiers; t++) {
        const u = 0.06 + (t / Math.max(1, tiers - 1)) * 0.9;
        const y = u * length;
        const xBase = Math.sin(u * Math.PI) * 4.5 * flip;
        const taper = Math.pow(1 - u * 0.78, 1.15); // Thick base -> thin apex
        const count = u < 0.35 ? 4 : u < 0.72 ? 3 : u < 0.9 ? 2 : 1;
        const spread = 15 * scale * taper;

        for (let i = 0; i < count; i++) {
            const frac = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
            const bx = xBase + frac * spread;
            const by = y + Math.abs(frac) * 3.2 * scale;
            const size = (4.6 + taper * 4.0) * scale;
            const tone = (t + i) % 3; // 0 = bright text-tinted, 1 = primary-text blend, 2 = primary-bg depth
            blossoms.push({ key: `${t}-${i}`, bx, by, size, tone, rot: frac * 22 });
        }
    }

    return (
        <g transform={`translate(${x}, 0)`}>
            <g
                style={{
                    transformOrigin: '0px 0px',
                    animation: `billuCanopySway ${duration}s ease-in-out ${delay}s infinite alternate`,
                }}
            >
                <path
                    d={stemCurve}
                    fill="none"
                    style={{ stroke: 'color-mix(in srgb, var(--color-primary) 54%, var(--color-text) 16%)' }}
                    strokeWidth={1.6 * scale}
                    strokeLinecap="round"
                />
                {blossoms.map((b) => {
                    const fillStyle =
                        b.tone === 0
                            ? 'color-mix(in srgb, var(--color-text) 76%, var(--color-primary) 24%)'
                            : b.tone === 1
                              ? 'color-mix(in srgb, var(--color-primary) 72%, var(--color-text) 28%)'
                              : 'color-mix(in srgb, var(--color-primary) 68%, var(--color-bg) 32%)';

                    return (
                        <g key={b.key} transform={`translate(${b.bx}, ${b.by}) rotate(${b.rot})`}>
                            {/* Multi-petal blossom silhouette */}
                            <ellipse
                                cx={-b.size * 0.38}
                                cy={0}
                                rx={b.size * 0.72}
                                ry={b.size * 0.92}
                                style={{ fill: fillStyle }}
                                opacity="0.92"
                            />
                            <ellipse
                                cx={b.size * 0.38}
                                cy={b.size * 0.08}
                                rx={b.size * 0.72}
                                ry={b.size * 0.92}
                                style={{ fill: fillStyle }}
                                opacity="0.94"
                            />
                            <ellipse
                                cx={0}
                                cy={b.size * 0.32}
                                rx={b.size * 0.68}
                                ry={b.size * 0.85}
                                style={{
                                    fill: 'color-mix(in srgb, var(--color-text) 62%, var(--color-primary) 38%)',
                                }}
                                opacity="0.9"
                            />
                            <circle
                                cx={0}
                                cy={b.size * 0.12}
                                r={b.size * 0.24}
                                style={{ fill: 'var(--color-text)' }}
                                opacity="0.82"
                            />
                        </g>
                    );
                })}
            </g>
        </g>
    );
}

/**
 * Pure illustrated 2D SVG Money-Plant & Accent-Flower Hero Canopy (zero spikey fronds).
 * Live-tinted with all 3 user theme colors (--color-bg, --color-primary, --color-text).
 */
export default function BotanicalCanopy({ isDesktop = false, containerWidth = false }) {
    const vw = isDesktop ? 1200 : 440;
    const vh = isDesktop ? 265 : 240;

    return (
        <Box
            aria-hidden="true"
            sx={{
                position: 'absolute',
                top: 0,
                left: containerWidth ? 0 : '50%',
                transform: containerWidth ? 'none' : 'translateX(-50%)',
                width: containerWidth ? '100%' : '100vw',
                height: containerWidth ? 'auto' : isDesktop ? '265px' : '240px',
                aspectRatio: containerWidth ? `${vw} / ${vh}` : undefined,
                maxHeight: containerWidth ? (isDesktop ? '220px' : '210px') : undefined,
                pointerEvents: 'none',
                zIndex: 0,
                overflow: 'hidden',
                contain: 'layout style paint',
                maskImage: 'linear-gradient(to bottom, black 78%, transparent 100%)',
                WebkitMaskImage: 'linear-gradient(to bottom, black 78%, transparent 100%)',
                '@keyframes billuCanopySway': {
                    '0%': { transform: 'rotate(-2deg)' },
                    '100%': { transform: 'rotate(2deg)' },
                },
                '@keyframes billuGarlandBreath': {
                    '0%': { transform: 'translateY(-1.5px)' },
                    '100%': { transform: 'translateY(2.5px)' },
                },
            }}
        >
            <svg
                viewBox={`0 0 ${vw} ${vh}`}
                preserveAspectRatio={containerWidth ? 'xMidYMin meet' : 'xMidYMin slice'}
                width="100%"
                height="100%"
                style={{ display: 'block', overflow: 'visible' }}
            >
                <defs>
                    <linearGradient id="billuLeafBright" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" style={{ stopColor: 'color-mix(in srgb, var(--color-primary) 58%, var(--color-text) 42%)' }} />
                        <stop offset="55%" style={{ stopColor: 'color-mix(in srgb, var(--color-primary) 72%, var(--color-bg) 28%)' }} />
                        <stop offset="100%" style={{ stopColor: 'color-mix(in srgb, var(--color-primary) 44%, var(--color-bg))' }} />
                    </linearGradient>
                    <linearGradient id="billuLeafMid" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" style={{ stopColor: 'color-mix(in srgb, var(--color-primary) 64%, var(--color-text) 16%)' }} />
                        <stop offset="60%" style={{ stopColor: 'color-mix(in srgb, var(--color-primary) 50%, var(--color-bg))' }} />
                        <stop offset="100%" style={{ stopColor: 'color-mix(in srgb, var(--color-primary) 30%, var(--color-bg))' }} />
                    </linearGradient>
                    <linearGradient id="billuLeafDeep" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" style={{ stopColor: 'color-mix(in srgb, var(--color-primary) 42%, var(--color-bg))' }} />
                        <stop offset="60%" style={{ stopColor: 'color-mix(in srgb, var(--color-primary) 26%, var(--color-bg))' }} />
                        <stop offset="100%" style={{ stopColor: 'color-mix(in srgb, var(--color-bg) 82%, var(--color-text) 18%)' }} />
                    </linearGradient>
                </defs>

                {isDesktop ? (
                    <>
                        {/* Desktop Horizontal Connecting Garland across the entire top width */}
                        <HorizontalGarland width={1200} />

                        {/* Back Depth Layer: Dense Shadow Pothos Curtain */}
                        <PothosVine x={12} length={245} leaves={11} scale={1.12} flip={1} duration={6.1} delay={-0.8} opacity={0.76} depth="back" />
                        <PothosVine x={62} length={220} leaves={10} scale={1.02} flip={-1} duration={5.6} delay={-2.1} opacity={0.74} depth="back" />
                        <PothosVine x={130} length={192} leaves={9} scale={0.94} flip={1} duration={5.8} delay={-1.3} opacity={0.72} depth="back" />
                        <PothosVine x={210} length={148} leaves={7} scale={0.84} flip={-1} duration={5.4} delay={-2.7} opacity={0.7} depth="back" />
                        <PothosVine x={340} length={96} leaves={5} scale={0.72} flip={1} duration={5.9} delay={-0.5} opacity={0.65} depth="back" />
                        <PothosVine x={515} length={78} leaves={4} scale={0.66} flip={-1} duration={5.5} delay={-1.9} opacity={0.62} depth="back" />
                        <PothosVine x={685} length={82} leaves={4} scale={0.66} flip={1} duration={5.7} delay={-2.4} opacity={0.62} depth="back" />
                        <PothosVine x={860} length={102} leaves={5} scale={0.74} flip={-1} duration={5.8} delay={-0.9} opacity={0.66} depth="back" />
                        <PothosVine x={990} length={154} leaves={7} scale={0.86} flip={1} duration={5.3} delay={-1.7} opacity={0.7} depth="back" />
                        <PothosVine x={1070} length={198} leaves={9} scale={0.95} flip={-1} duration={5.9} delay={-2.5} opacity={0.72} depth="back" />
                        <PothosVine x={1138} length={226} leaves={10} scale={1.04} flip={1} duration={5.5} delay={-0.6} opacity={0.74} depth="back" />
                        <PothosVine x={1188} length={246} leaves={11} scale={1.12} flip={-1} duration={6.2} delay={-1.8} opacity={0.76} depth="back" />

                        {/* Foreground Layer: Sunlit Money-Plant Vines */}
                        <PothosVine x={36} length={230} leaves={11} scale={1.06} flip={-1} duration={5.3} delay={-0.4} />
                        <PothosVine x={96} length={198} leaves={9} scale={0.95} flip={1} duration={4.8} delay={-1.6} />
                        <PothosVine x={168} length={158} leaves={8} scale={0.86} flip={-1} duration={5.2} delay={-2.4} />
                        <PothosVine x={265} length={112} leaves={6} scale={0.76} flip={1} duration={4.7} delay={-0.9} />
                        <PothosVine x={430} length={84} leaves={4} scale={0.68} flip={-1} duration={5.1} delay={-2.1} opacity={0.9} />
                        <PothosVine x={770} length={86} leaves={4} scale={0.68} flip={1} duration={5.0} delay={-1.2} opacity={0.9} />
                        <PothosVine x={935} length={118} leaves={6} scale={0.78} flip={-1} duration={4.8} delay={-2.8} />
                        <PothosVine x={1032} length={164} leaves={8} scale={0.88} flip={1} duration={5.3} delay={-0.7} />
                        <PothosVine x={1104} length={204} leaves={9} scale={0.96} flip={-1} duration={4.9} delay={-1.5} />
                        <PothosVine x={1164} length={234} leaves={11} scale={1.06} flip={1} duration={5.5} delay={-2.2} />

                        {/* Desktop Balanced Tapering Accent Flower Racemes */}
                        <FlowerRaceme x={74} length={160} tiers={10} scale={0.92} flip={1} duration={4.5} delay={-1.1} />
                        <FlowerRaceme x={242} length={114} tiers={8} scale={0.78} flip={-1} duration={4.9} delay={-2.3} />
                        <FlowerRaceme x={600} length={92} tiers={7} scale={0.72} flip={1} duration={5.0} delay={-0.5} />
                        <FlowerRaceme x={958} length={118} tiers={8} scale={0.78} flip={1} duration={4.7} delay={-1.8} />
                        <FlowerRaceme x={1126} length={164} tiers={10} scale={0.92} flip={-1} duration={4.6} delay={-2.6} />
                    </>
                ) : (
                    <>
                        {/* Mobile Back Depth Layer: Dense Shadow Pothos Curtain */}
                        <PothosVine x={6} length={225} leaves={11} scale={0.98} flip={1} duration={6.0} delay={-0.7} opacity={0.78} depth="back" />
                        <PothosVine x={36} length={202} leaves={10} scale={0.9} flip={-1} duration={5.4} delay={-1.9} opacity={0.74} depth="back" />
                        <PothosVine x={74} length={168} leaves={8} scale={0.82} flip={1} duration={5.7} delay={-2.5} opacity={0.72} depth="back" />
                        <PothosVine x={118} length={114} leaves={6} scale={0.72} flip={-1} duration={5.2} delay={-1.1} opacity={0.68} depth="back" />
                        <PothosVine x={322} length={118} leaves={6} scale={0.72} flip={1} duration={5.3} delay={-2.2} opacity={0.68} depth="back" />
                        <PothosVine x={366} length={172} leaves={8} scale={0.82} flip={-1} duration={5.8} delay={-0.9} opacity={0.72} depth="back" />
                        <PothosVine x={404} length={206} leaves={10} scale={0.9} flip={1} duration={5.5} delay={-1.6} opacity={0.74} depth="back" />
                        <PothosVine x={434} length={226} leaves={11} scale={0.98} flip={-1} duration={6.1} delay={-2.8} opacity={0.78} depth="back" />

                        {/* Mobile Foreground Layer: Lush Sunlit Money-Plant Vines */}
                        <PothosVine x={20} length={210} leaves={10} scale={0.94} flip={-1} duration={5.3} delay={-0.4} />
                        <PothosVine x={54} length={182} leaves={9} scale={0.86} flip={1} duration={4.8} delay={-1.7} />
                        <PothosVine x={94} length={138} leaves={7} scale={0.76} flip={-1} duration={5.1} delay={-2.4} />
                        <PothosVine x={148} length={78} leaves={4} scale={0.64} flip={1} duration={4.9} delay={-1.0} opacity={0.88} />
                        <PothosVine x={292} length={78} leaves={4} scale={0.64} flip={-1} duration={5.0} delay={-2.1} opacity={0.88} />
                        <PothosVine x={346} length={142} leaves={7} scale={0.76} flip={1} duration={5.2} delay={-0.8} />
                        <PothosVine x={386} length={186} leaves={9} scale={0.86} flip={-1} duration={4.9} delay={-1.9} />
                        <PothosVine x={420} length={212} leaves={10} scale={0.94} flip={1} duration={5.4} delay={-2.6} />

                        {/* Mobile Tapering Accent Flower Racemes (2 smaller sprays framing the top-center bouquet) */}
                        <FlowerRaceme x={132} length={92} tiers={7} scale={0.72} flip={-1} duration={4.8} delay={-2.3} />
                        <FlowerRaceme x={308} length={94} tiers={7} scale={0.72} flip={1} duration={4.7} delay={-0.6} />
                    </>
                )}
            </svg>
        </Box>
    );
}
