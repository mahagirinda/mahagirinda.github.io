// Draw the woodcut from back to front. Each ridge masks the hatching behind it.
(() => {
    const scene = document.querySelector('.contours');
    const layers = document.createDocumentFragment();
    const { sin, cos, exp, abs } = Math;

    function draw(line, width, fill = 'none', opacity = 1) {
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', line);
        path.setAttribute('fill', fill);
        path.setAttribute('stroke-width', width);
        path.setAttribute('opacity', opacity);
        layers.append(path);
    }

    function contour(height, start = 0) {
        let line = '';
        for (let x = start; x <= 480; x += 2) {
            line += (x === start ? 'M' : 'L') + x + ' ' + height(x).toFixed(1);
        }
        return line;
    }

    function ridge(height, start, rows, spacing, width, opacity = 1) {
        draw(contour(height, start) + 'V330H' + start + 'Z', 1.4, 'var(--paper)');
        for (let i = 1; i <= rows; i++) {
            draw(contour(x => height(x) + spacing(x, i), start), width(i), 'none', opacity);
        }
    }

    const horizon = x => 172 - 58 * exp(-(((x - 394) / 72) ** 2))
        + .8 * cos(x * .52) + 2 * sin(x * .15) + 3 * sin(x * .074);
    const summit = x => 185 + 24 * cos(x / 93) - 67 * exp(-(abs((x - 224) / 68) ** 1.4))
        + 1.5 * sin(x * .13) + .85 * sin(x * .35) + .8 * cos(.7 * x);
    const valley = x => 220 + 16 * cos(x / 66) - 37 * exp(-(((x - 87) / 65) ** 2))
        - 43 * exp(-(((x - 470) / 69) ** 2)) + 3 * sin(x * .043);

    ridge(horizon, 224, 27, (x, i) => i * (3.7 + .4 * sin(x / 51)), () => .93, .8);
    ridge(summit, 52, 32, (x, i) => i * (3.55 + .75 * cos(.047 * x + i * .07)
        + .55 * sin(x * .008 + i * .23)), () => 1.3);
    ridge(valley, 12, 43, (x, i) => i * (3.25 - .63 * sin(x * .022))
        + .7 * sin(x * .17 + i * .8), () => 1.7);

    const west = x => 188 + .27 * x + 7 * sin(x / 43 - 1.5) + 2 * cos(x / 66);
    const east = x => 221 + .25 * (480 - x) + 7 * sin(x / 44 - .7) + 2.5 * cos(x / 18);
    for (const field of [west, east]) {
        ridge(field, 0, 29, (x, i) => i * ((field === west ? 6.4 - .009 * x : 3.9 + .006 * x)
            + .065 * sin(x / 28 + i * .12)), i => i % 4 === 0 ? 3.8 : 1.6);
    }
    scene.replaceChildren(layers);
})();
