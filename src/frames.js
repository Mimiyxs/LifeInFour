import source from "./frames.webp";

// Locations of the five unique tiles in the supplied sheet.
const tiles = [
    ["Pink bear",96,104,467,372],
    ["Cherry crab",628,100,464,370],
    ["Blue crown",94,563,468,374],
    ["Bunny",624,570,470,373],
    ["Blue cat",94,1020,460,370]
];

// Clear only the connected white opening, preserving white decorations.
function overlay(sheet,x,y,w,h) {
    const tile = document.createElement("canvas");
    tile.width=w;
    tile.height=h;
    const ctx=tile.getContext("2d");
    ctx.drawImage(sheet,x,y,w,h,0,0,w,h);
    const pixels=ctx.getImageData(0,0,w,h);
    const rgba=pixels.data;
    const stack=[Math.floor(h*.57)*w+Math.floor(w/2)];
    while(stack.length) {
        const i=stack.pop();
        const p=i*4;
        if (!rgba[p+3] || Math.min(rgba[p],rgba[p+1],rgba[p+2])<241) continue;
        rgba[p+3]=0;
        if(i%w) stack.push(i-1);
        if(i%w<w-1) stack.push(i+1);
        stack.push(i-w,i+w);
    }
    ctx.putImageData(pixels,0,0);
    return tile;
}

export async function setupFrames(select) {
    const grid=document.querySelector("#frames");
    const sheet=new Image();
    sheet.src=source;
    await sheet.decode();
    function add(name,tile) {
        const button=document.createElement("button");
        button.title=name;
        button.setAttribute("aria-label",name);
        button.setAttribute("aria-pressed",String(!tile));
        if(tile) button.append(tile);
        else button.textContent="None";
        button.onclick=()=>{
            for(const option of grid.children)
                option.setAttribute("aria-pressed",String(option===button));
            select(tile);
        };
        grid.append(button);
    }
    add("No frame",null);
    for(const [name,...rect] of tiles) add(name,overlay(sheet,...rect));
}
