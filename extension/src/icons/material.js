// Static, premultiplied RGBA. Work in source pixels until the final transform.
import GdkPixbuf from 'gi://GdkPixbuf';

const linear = GdkPixbuf.InterpType.BILINEAR;
const N = 28;

export function bounds(image) {
    const {width, height} = image;
    if (!image.has_alpha)
        return {x: 0, y: 0, width, height};
    const sample = image.scale_simple(N, N, linear);
    const pixels = sample.get_pixels();
    // Keep introspected GObject property reads out of the pixel loops.
    const stride = sample.rowstride;
    const channels = sample.n_channels;
    let left = N, top = N, right = -1, bottom = -1;
    for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
            if (pixels[y * stride + x * channels + 3] <= 100)
                continue;
            left = Math.min(left, x);
            top = Math.min(top, y);
            right = Math.max(right, x);
            bottom = Math.max(bottom, y);
        }
    }
    if (right < 0)
        return null;
    return {x: left * width / N, y: top * height / N,
        width: (right + 1 - left) * width / N, height: (bottom + 1 - top) * height / N};
}

export function fit(crop, size) {
    const scale = size * (122 / 160) / Math.max(crop.width, crop.height);
    const width = crop.width * scale;
    const height = crop.height * scale;
    return {scale, width, height, x: (size - width) / 2, y: (size - height) / 2};
}

// Signed distance to a circular-corner rounded square, in physical pixels.
function distance(x, y, half, radius) {
    const u = Math.abs(x) - half + radius;
    const v = Math.abs(y) - half + radius;
    if (u <= 0 || v <= 0)
        return Math.max(u, v) - radius;
    return Math.sqrt(u * u + v * v) - radius;
}

const coverage = d => Math.min(1, Math.max(0, 0.5 - d));

// The 122-unit artwork square lies wholly inside both rounded paths.
// Consequently the border can be baked once without ever covering artwork.
export function surface(size, scale) {
    const pixels = new Uint8ClampedArray(size * size * 4);
    const k = size / 160;
    const r = size * 0.23;
    const half = size / 2;
    for (let i = 0; i < size * size; i++) {
        const x = i % size + 0.5;
        const y = Math.floor(i / size) + 0.5;
        const fill = coverage(distance(x - half, y - half, 79 * k, 36 * k));
        const d = distance(x - half, y - half, half, r);
        const stroke = (coverage(d) - coverage(d + scale)) * (85 / 255);
        const t = Math.min(1, (28 * x + 160 * y) / (k * (28 * 28 + 160 * 160)));
        const a = (1 - t) * 142 * fill * (1 - stroke);
        const b = t * 52 * fill * (1 - stroke);
        pixels[4 * i] = (236 * a + 210 * b) / 255 + 255 * stroke;
        pixels[4 * i + 1] = (247 * a + 229 * b) / 255 + 255 * stroke;
        pixels[4 * i + 2] = pixels[4 * i + 3] = a + b + 255 * stroke;
    }
    return pixels;
}

export function compose(image, size, base) {
    const crop = bounds(image);
    if (!crop)
        return null;
    const target = fit(crop, size);
    const x = Math.floor(target.x);
    const y = Math.floor(target.y);
    const width = size - 2 * x;
    const height = size - 2 * y;
    const art = GdkPixbuf.Pixbuf.new(GdkPixbuf.Colorspace.RGB, image.has_alpha, 8, width, height);
    image.scale(art, 0, 0, width, height, target.x - x - crop.x * target.scale,
        target.y - y - crop.y * target.scale, target.scale, target.scale, linear);
    const data = art.get_pixels();
    const output = base.slice();
    const channels = art.n_channels;
    const stride = art.rowstride;
    for (let row = 0; row < height; row++) {
        const v = Math.min(1, row + 1 - (target.y - y), height - row - (target.y - y));
        for (let col = 0; col < width; col++) {
            const src = row * stride + col * channels;
            const dst = ((row + y) * size + col + x) * 4;
            const u = Math.min(1, col + 1 - (target.x - x), width - col - (target.x - x));
            const a = (channels === 4 ? data[src + 3] / 255 : 1) * u * v;
            for (let c = 0; c < 3; c++)
                output[dst + c] = data[src + c] * a + base[dst + c] * (1 - a);
            output[dst + 3] = 255 * a + base[dst + 3] * (1 - a);
        }
    }
    return new Uint8Array(output.buffer);
}

export const shadows = [
    {blur: 0.16, offset: 0.048, color: [5, 10, 20], alpha: 82},
    {blur: 0.25, offset: 0.098, color: [5, 11, 24], alpha: 112},
    {blur: 0.09, offset: 0.017, color: [5, 10, 20], alpha: 82},
];

// A shared soft edge for each elevation. Leave room for the full falloff.
export function shadow(size, state) {
    const {blur, color} = shadows[state];
    // The reference side falloff best matches a smoothstep half-width
    // of 0.8 times the Qt blur radius (six 70 px reference samples).
    const falloff = 0.8 * blur * size;
    const pad = Math.ceil(size * 0.25);
    const side = size + 2 * pad;
    const data = new Uint8ClampedArray(side * side * 4);
    for (let i = 0; i < side * side; i++) {
        const d = distance(i % side + 0.5 - side / 2, Math.floor(i / side) + 0.5 - side / 2,
            size / 2, 0.23 * size);
        const t = Math.min(1, Math.max(0, 0.5 - d / (2 * falloff)));
        const a = t * t * (3 - 2 * t) * 112 / 255;
        for (let c = 0; c < 3; c++)
            data[4 * i + c] = color[c] * a;
        data[4 * i + 3] = 255 * a;
    }
    return {pad, side, bytes: new Uint8Array(data.buffer)};
}
