import { setupFrames } from "./frames.js";

import React from "react";
import { createRoot } from "react-dom/client";
import Background from "./Background.jsx";

import { startCamera, stopCamera } from "./camera.js";
import { captureFrame, makePhotoStrip } from "./photobooth.js";

createRoot(document.getElementById("shader-background")).render(
    React.createElement(Background)
);

const video = document.getElementById("camera");
const placeholder = document.getElementById("placeholder");
const countdown = document.getElementById("countdown");
const status = document.getElementById("status");
const progress = document.getElementById("progress");
const gallery = document.getElementById("gallery");

const startButton = document.getElementById("startButton");
const photoButton = document.getElementById("photoButton");

const result = document.getElementById("result");
const photoStrip = document.getElementById("photoStrip");
const downloadButton = document.getElementById("downloadButton");
const retakeResultButton = document.getElementById("retakeResultButton");


let stream = null;
let photos = [];
const auto = document.querySelector("#auto");
const color = document.querySelector("#color");
const palette = document.querySelector("#palette");
let busy = false;
let session = 0;

function refresh() {
    startButton.disabled = !!stream || busy || photos.length === 4;
    photoButton.disabled = !stream || busy || photos.length === 4;
    photoButton.textContent = auto.checked ? "Start Auto Shoot" : "Take Photo";
}

function paint() {
    for (const swatch of palette.children) {
        swatch.setAttribute("aria-pressed", swatch.value === color.value);
    }
    if (photos.length === 4) {
        makePhotoStrip(photoStrip, photos, color.value, photoFrames);
        drawStickers();
    }
}

const photoFrames = Array(4).fill(null);
const targets = [...document.querySelectorAll("#targets button")];
let selected = 0;
function selectPhoto(i) {
    selected = i;
    targets.forEach((button,n) => button.setAttribute("aria-pressed", n === i));
    document.querySelector("#editing").textContent = "Editing photo " + (i+1);
    document.querySelector("#selection").style.top = (110 + i*502)/22 + "%";
    for (const option of document.querySelectorAll("#frames button")) {
        option.setAttribute("aria-pressed", option.querySelector("canvas") === photoFrames[i]);
    }
}
targets.forEach((button,i) => {
    button.setAttribute("aria-label","Photo " + (i+1));
    button.onclick = () => selectPhoto(i);
});
selectPhoto(0);
setupFrames(frame => { photoFrames[selected] = frame; paint(); }).catch(() => {
    document.querySelector("#frames").textContent = "Frames unavailable. Please reload.";
});
const stickers = [];
const history = [];
const undo = document.querySelector("#undoSticker");
const clear = document.querySelector("#clearStickers");
const emojiGrid = document.querySelector("#emojis");
const collection = [
    "🎀 🧸 🐰 🐱 🐻 🦢", "🩷 💋 💌 💕 💗 💘", "🍓 🍒 🍰 🧁 🍮 🍡",
    "✨ ⭐ 🌙 🫧 🦋 🌸", "🎧 💿 📸 🪞 🕯️ 🩰"
];

function drawStickers() {
    const ctx = photoStrip.getContext("2d");
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '132px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    ctx.fillStyle = "#30252b";
    for (const item of stickers) ctx.fillText(item.emoji, item.x, item.y);
    ctx.restore();
    undo.disabled = !history.length;
    clear.disabled = !stickers.length;
}

function remember() {
    history.push(stickers.map(item => ({...item})));
    if (history.length > 50) history.shift();
}
for (const emoji of collection.join(" ").split(" ")) {
    const button = document.createElement("button");
    button.textContent = emoji;
    button.setAttribute("aria-label", "Add " + emoji);
    button.onclick = () => {
        remember();
        const n = stickers.length;
        stickers.push({emoji, x: n % 2 ? 595 : 125, y: 200 + 502 * (Math.floor(n/2) % 4) + (Math.floor(n/8)%3)*130});
        paint();
    };
    emojiGrid.append(button);
}
undo.onclick = () => {
    if (history.length) stickers.splice(0, stickers.length, ...history.pop());
    paint();
};
clear.onclick = () => {
    remember();
    stickers.length = 0;
    paint();
};

// Convert display coordinates to the full-resolution PNG coordinate system.
function point(event) {
    const rect = photoStrip.getBoundingClientRect();
    return {
        x: (event.clientX - rect.left) * photoStrip.width / rect.width,
        y: (event.clientY - rect.top) * photoStrip.height / rect.height
    };
}
let drag;
photoStrip.onpointerdown = event => {
    if (drag || event.button !== 0) return;
    const p = point(event);
    const index = stickers.findLastIndex(s => Math.abs(p.x-s.x)<85 && Math.abs(p.y-s.y)<85);
    if (index < 0) {
        const row = Math.floor((p.y-110)/502);
        if (row >= 0 && row < 4 && p.x >= 40 && p.x <= 680 && p.y-110-row*502 < 480) {
            selectPhoto(row);
        }
        return;
    }
    remember();
    const [item] = stickers.splice(index,1);
    stickers.push(item);
    drag = {item, id:event.pointerId, dx:p.x-item.x, dy:p.y-item.y};
    photoStrip.setPointerCapture(event.pointerId);
    paint();
};
photoStrip.onpointermove = event => {
    if (!drag || drag.id !== event.pointerId) return;
    const p = point(event);
    drag.item.x = Math.max(76,Math.min(644,p.x-drag.dx));
    drag.item.y = Math.max(80,Math.min(2120,p.y-drag.dy));
    paint();
};
photoStrip.onlostpointercapture = () => { drag = null; };

const shades = [
    "ffffff fff2db fde3eb f1e4ff e2efff dbf8ee",
    "e4e1e4 ffdb99 f3a3bf d3b4fa 98ccff 92e3c6",
    "b6afb5 ffa56b ef6598 a480ea 549fe6 42bead",
    "756b74 d76538 c41e60 774ab8 3166bb 168074",
    "19161a 76382b 711e43 402457 183453 124842"
];
for (const hex of shades.join(" ").split(" ")) {
    const swatch = document.createElement("button");
    swatch.value = "#" + hex;
    swatch.style.backgroundColor = swatch.value;
    swatch.setAttribute("aria-label", "Strip color " + swatch.value);
    swatch.onclick = () => {
        color.value = swatch.value;
        paint();
    };
    palette.append(swatch);
}
color.oninput = paint;
auto.onchange = refresh;

function disconnect() {
    session++;
    stopCamera(stream);
    stream = null;
    video.srcObject = null;
    countdown.hidden = true;
    status.textContent = "Click Start Camera to resume.";
    refresh();
    placeholder.hidden = false;
}
startButton.onclick = async () => {
    startButton.disabled = true;
    const id = session;
    try {
        const camera = await startCamera(video);
        if (session !== id) return stopCamera(camera);
        stream = camera;
        stream.getVideoTracks()[0].onended = disconnect;
        placeholder.hidden = true;
        status.textContent = "Camera ready!";
    } catch {
        status.textContent = "Could not open camera. Check your permissions.";
    }
    refresh();
};

photoButton.onclick = async () => {
    if (busy || !stream || photos.length >= 4) return;
    const id = session;
    busy = true;
    refresh();
    try {
        do {
            status.textContent = 'Get ready for photo ' + (photos.length + 1) + ' of 4!';
            countdown.hidden = false;
            for (let i = 3; i > 0; i--) {
                countdown.textContent = i;
                await new Promise(resolve => setTimeout(resolve,1000));
                if (session !== id) return;
            }
            countdown.hidden = true;
            const img = new Image();
            img.src = captureFrame(video);
            await img.decode();
            if (session !== id) return;
            img.alt = "Photo " + (photos.length + 1);
            photos.push(img);
            gallery.append(img);
            progress.textContent = photos.length + " / 4 photos";
            status.textContent = "Photo " + photos.length + " captured!";
        } while (auto.checked && photos.length < 4);

        if (photos.length === 4) {
            result.hidden = false;
            paint();
            status.textContent = "Your photo strip is ready!";
            result.scrollIntoView({block:"start"});
        }
    } catch (error) {
        status.textContent = "Could not capture photo. Please try again.";
        console.error(error);
    } finally {
        busy = false;
        refresh();
    }
};

retakeResultButton.onclick = () => {
    photoFrames.fill(null);
    selectPhoto(0);
    stickers.length = history.length = 0;
    drag = null;
    photos = [];
    gallery.replaceChildren();
    progress.textContent = "0 / 4 photos";
    photoStrip.getContext("2d").clearRect(0,0,720,2200);
    result.hidden = true;
    status.textContent = stream ? "Take four new photos!" : "Click Start Camera to begin.";
    refresh();
    document.querySelector(".studio").scrollIntoView();
    (stream ? photoButton : startButton).focus({preventScroll:true});
};

downloadButton.onclick = async () => {
    const url = photoStrip.toDataURL("image/png");
    if (navigator.maxTouchPoints && navigator.canShare && navigator.share) {
        try {
            const bytes = Uint8Array.from(atob(url.split(",")[1]), c => c.charCodeAt(0));
            const file = new File([bytes], "LifeInFour.png", {type:"image/png"});
            if (navigator.canShare({files:[file]})) {
                await navigator.share({files:[file]});
                return;
            }
        } catch (error) {
            if (error.name === "AbortError") return;
        }
    }
    const link = document.createElement("a");
    link.href = url;
    link.download = "LifeInFour.png";
    document.body.append(link);
    link.click();
    link.remove();
};
window.addEventListener("pagehide",disconnect);
document.addEventListener("visibilitychange", () => {
    if (document.hidden && busy) {
        session++;
        countdown.hidden = true;
        status.textContent = "Shoot paused. Press the photo button to continue.";
    }
});
refresh();

const aboutDialog = document.querySelector("#aboutDialog");
document.querySelector("#aboutButton").onclick = () => {
    if (busy) {
        session++;
        countdown.hidden = true;
        status.textContent = "Shoot paused. Press the photo button to continue.";
    }
    aboutDialog.showModal();
};
