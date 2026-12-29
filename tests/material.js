import GdkPixbuf from 'gi://GdkPixbuf';
import GLib from 'gi://GLib';
import {bounds, fit, surface, compose, shadow} from '../extension/src/icons/material.js';

function check(value, label) {
    if (!value)
        throw Error(label);
}

function image(w, h, alpha, pixel) {
    const channels = alpha ? 4 : 3;
    const stride = w * channels + 8;
    const bytes = new Uint8Array(stride * h);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const i = y * stride + x * channels;
            bytes.set([231, 47, 89], i);
            if (alpha)
                bytes[i + 3] = pixel(x,y);
        }
    }
    return GdkPixbuf.Pixbuf.new_from_bytes(new GLib.Bytes(bytes), GdkPixbuf.Colorspace.RGB,
        alpha, 8, w, h, stride);
}

const fixtures = [
    [28,28,() => 255,[0,0,28,28]],
    [28,28,() => 0,null],
    [28,28,(x,y) => Math.hypot(x-13.5,y-13.5) < 10 ? 255 : 0,[4,4,20,20]],
    [168,56,() => 255,[0,0,168,56]],
    [56,168,() => 255,[0,0,56,168]],
    [56,84,(x,y) => x>=8 && x<46 && y>=6 && y<66 ? 255 : 0,[8,6,38,60]],
    [280,280,(x,y) => x>=130 && x<150 && y>=130 && y<150 ? 255 : 0,[130,130,20,20]],
    [28,28,x => x===0 ? 100 : 101,[1,0,27,28]],
    [28,28,(x,y) => x===13 && y===13 ? 255 : 0,[13,13,1,1]],
    [28,28,(x,y) => x===0 || y===27 ? 255 : 0,[0,0,28,28]],
    [43,27,null,[0,0,43,27]],
    [384,192,() => 255,[0,0,384,192]],
];
for (const [w,h,pixel,expected] of fixtures) {
    const source = image(w,h,!!pixel,pixel);
    const crop = bounds(source);
    check(JSON.stringify(crop && Object.values(crop)) === JSON.stringify(expected), JSON.stringify(crop));
    if (!crop) {
        check(!compose(source,70,surface(70,1)), 'Empty artwork');
        continue;
    }
    const t = fit(crop,160);
    check(Math.abs(Math.max(t.width,t.height)-122) < 1e-6 &&
        Math.abs(t.width/t.height - crop.width/crop.height)<1e-6 &&
        t.x+t.width/2===80 && t.y+t.height/2===80, 'Crop mapping');
}
const solid = image(28,28,true,() => 255);
const hole = image(28,28,true,(x,y) => x >= 10 && x < 18 && y >= 10 && y < 18 ? 0 : 255);
for (const logical of [32,48,64,70,80,96,128,160,192]) {
    for (const scale of [1,1.25,1.5,1.75,2]) {
        const size = Math.round(logical * scale);
        const base = surface(size,scale);
        const center = 4 * (size+1) * Math.floor(size/2);
        const full = compose(solid,size,base);
        const gap = compose(hole,size,base);
        check(!full[3] && full.slice(center,center+4).join() === '231,47,89,255','Colour or corner');
        check(gap.slice(center,center+4).join() === base.slice(center,center+4).join(), 'Interior alpha');
        const mid = Math.floor(size/2);
        const at = (x,y) => base[4*(y*size+x)+3];
        check(at(mid,3) > at(mid,size-4) && at(3,mid) > at(size-4,mid), 'Gradient direction');
        check(at(mid,0)>0 && at(0,mid)>0 && at(mid,size-1)>0 && at(size-1,mid)>0, 'Border');
        for (let i = 0; i < 3; i++) {
            const {side,bytes} = shadow(size,i);
            check(!bytes[3] && !bytes[side*4*mid+3] && side > size, 'Shadow bounds');
        }
    }
}
print('PASS 12 source fixtures, 45 size/scale combinations and 135 shadow masks');
