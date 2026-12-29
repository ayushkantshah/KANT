// Compare matching 70 px applications without copying reference artwork.
// The original wallpaper is unavailable. Estimate it from each row's two
// exterior samples and infer transmission from two controlled Shell captures.
import GdkPixbuf from 'gi://GdkPixbuf';
import GLib from 'gi://GLib';

const [reference, run] = ARGV;
function read(path) {
    const p = GdkPixbuf.Pixbuf.new_from_file(path);
    const pixels = p.get_pixels();
    const stride = p.rowstride, n = p.n_channels;
    return (x,y,c) => pixels[y*stride+x*n+c];
}
const ref = read(reference);
const dark = read(run+'/.dev/dark.png');
const bright = read(run+'/.dev/bright.png');
const log = new TextDecoder().decode(GLib.file_get_contents(run+'/icons.log')[1]);
const items = JSON.parse(log.split('Calibration ')[1].split('\n')[0]);
const mean = a => (a.reduce((x,y)=>x+y,0)/a.length).toFixed(2);
for (const [match,left,top] of [[/snap-store/i,193,17],[/easytag/i,22,206],
    [/google-chrome/i,876,206],[/colorpicker|color-picker|gcolor3/i,364,112],
    [/firmware/i,705,206],[/gwenview/i,1047,206]]) {
    const item = items.find(([id]) => match.test(id));
    if (!item)
        continue;
    const [id,tx,ty,size] = item;
    if (size !== 70)
        throw Error('Expected 70 px capture');
    const face = [], rim = [], shadow = [], art = [];
    for (let y=0;y<70;y++) {
        for (let x=-14;x<84;x++) {
            const edge = Math.min(x,69-x,y,69-y);
            const array = edge<0 ? shadow : edge<2 ? rim : edge<7 ? face : art;
            for (let c=0;c<3;c++) {
                const u = Math.round(tx)+x, v = Math.round(ty)+y;
                const a = ref(left-19,top+y,c), b = ref(left+88,top+y,c);
                const bg = a+(b-a)*(x+19)/107;
                const d = dark(u,v,c);
                const trans = (bright(u,v,c)-d)/([245,246,248][c]-[17,19,27][c]);
                const estimate = d+trans*(bg-[17,19,27][c]);
                array.push(Math.abs(estimate-ref(left+x,top+y,c)));
            }
        }
    }
    print(id,'estimated RGB MAE /255', 'material',mean(face),'rim',mean(rim),
        'exterior',mean(shadow),'art region',mean(art));
}
