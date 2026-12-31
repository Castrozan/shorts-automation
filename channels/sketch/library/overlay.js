export function createOverlay(THREE, episode) {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(0, 1080, 1920, 0, -1, 1);
  const card = (width, height, draw) => {
    const canvas = Object.assign(document.createElement("canvas"), { width, height });
    draw(canvas.getContext("2d"));
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, toneMapped: false }));
    scene.add(mesh);
    return mesh;
  };
  const heading = card(860, 240, (pen) => {
    pen.fillStyle = "#ffe81f"; pen.beginPath(); pen.roundRect(10, 10, 840, 220, 28); pen.fill();
    pen.fillStyle = "#141210"; pen.textAlign = "center"; pen.textBaseline = "middle";
    let size = 92;
    do { pen.font = `${size}px Title`; size -= 2; } while (Math.max(...episode.title.map((line) => pen.measureText(line).width)) > 790);
    episode.title.forEach((line, index) => pen.fillText(line, 430, 136 + (index - (episode.title.length - 1) / 2) * 100));
  });
  heading.position.set(540, 1920 - 270, 0);
  const lines = episode.captions.map((caption) => {
    const mesh = card(1000, 190, (pen) => {
      pen.textAlign = "center"; pen.textBaseline = "middle"; pen.lineJoin = "round";
      let size = 104;
      do { pen.font = `${size}px Title`; size -= 2; } while (pen.measureText(caption.text).width > 930);
      pen.strokeStyle = "#120d0b"; pen.lineWidth = 24; pen.strokeText(caption.text, 500, 104);
      pen.fillStyle = "#fffaf0"; pen.fillText(caption.text, 500, 104);
    });
    mesh.position.set(540, 1920 - 1500, 0);
    return { ...caption, mesh };
  });
  return {
    scene, camera,
    update(time) {
      for (const { mesh, at, until } of lines) {
        mesh.visible = time >= at && time < until;
        mesh.scale.setScalar(1 + 0.16 * Math.exp(-Math.max(0, time - at) * 18));
      }
    },
  };
}
