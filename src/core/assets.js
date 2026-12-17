// GLB files are wrapped in scripts so that double-clicking the HTML works without a server.
const SolarAssets = (() => {
  const pending = new Map();
  const loader = new THREE.GLTFLoader();

  function load(key) {
    if (pending.has(key)) return pending.get(key).promise;
    const tag = document.createElement('script');
    const entry = {};
    entry.promise = new Promise((resolve, reject) => {
      entry.resolve = resolve;
      entry.reject = reject;
    }).finally(() => {
      tag.remove();
      pending.delete(key);
    });
    pending.set(key, entry);
    tag.src = 'assets/solar/' + key + '.glb.js';
    tag.onerror = () => entry.reject(new Error('无法读取 ' + tag.src));
    tag.onload = () => {
      if (!entry.received) entry.reject(new Error('无效模型包 ' + key));
    };
    document.head.appendChild(tag);
    return entry.promise;
  }

  function receive(key, data) {
    const entry = pending.get(key);
    if (!entry || entry.received) return;
    entry.received = true;
    try {
      let bytes;
      if (Uint8Array.fromBase64) {
        bytes = Uint8Array.fromBase64(data);
      } else {
        const raw = atob(data);
        bytes = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      }
      loader.parse(bytes.buffer, '', gltf => {
        const parts = {};
        gltf.scene.traverse(obj => { if (obj.isMesh) parts[obj.name] = obj; });
        if (!parts[key === 'overview' ? 'sun_low' : key]) {
          entry.reject(new Error('缺少主网格 ' + key));
          return;
        }
        entry.resolve(parts);
      }, entry.reject);
    } catch (err) {
      entry.reject(err);
    }
  }

  // Each detail GLB owns all of its buffers and images. No overview textures are released here.
  function release(model) {
    const resources = new Set();
    model.traverse(node => {
      if (!node.isMesh && !node.isPoints) return;
      resources.add(node.geometry);
      resources.add(node.material);
      for (const u of Object.values(node.material.uniforms || {})) {
        if (!u.shared && u.value && u.value.isTexture) resources.add(u.value);
      }
    });
    resources.forEach(item => {
      item.dispose();
      if (item.isTexture && item.image && item.image.close) item.image.close();
    });
  }

  return { load, receive, release };
})();
