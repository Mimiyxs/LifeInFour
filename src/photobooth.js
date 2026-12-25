export function captureFrame(video) {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 480;
    const ctx = canvas.getContext("2d");

    const scale = Math.max(
        canvas.width / video.videoWidth,
        canvas.height / video.videoHeight
    );
    const cropWidth = canvas.width / scale;
    const cropHeight = canvas.height / scale;
    const cropX = (video.videoWidth - cropWidth) / 2;
    const cropY = (video.videoHeight - cropHeight) / 2;

    // Mirror the photo
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);

    ctx.drawImage(
        video,
        cropX, cropY, cropWidth, cropHeight,
        0, 0, canvas.width, canvas.height
    );
    return canvas.toDataURL("image/png");
}

/* Combine four photos into one strip */
export function makePhotoStrip(canvas, photos, color, frames = []) {
    const ctx = canvas.getContext("2d");
    const [r,g,b] = color.slice(1).match(/../g).map(hex => parseInt(hex,16));
    const ink = (299*r + 587*g + 114*b) / 1000 > 145 ? "#30252b" : "#ffffff";
    ctx.fillStyle = color;
    ctx.fillRect(0,0,720,2200);
    ctx.fillStyle = ink;
    ctx.textAlign = "center";
    ctx.font = "bold 46px Georgia";
    ctx.fillText("LifeInFour",360,70);
    ctx.font = "26px Georgia";
    ctx.fillText("little moments",360,2150);
    photos.forEach((photo,i) => {
        const y = 110 + i * 502;
        ctx.fillStyle = "white";
        ctx.fillRect(35,y-5,650,490);
        ctx.drawImage(photo,40,y,640,480);
        if (frames[i]) ctx.drawImage(frames[i],40,y,640,480);
    });
}
