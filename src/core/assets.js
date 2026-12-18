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

  // No dependency on the window or Three.js. The same decoder can run inside
  // a short-lived Blob worker when loading a large portrait from file://.
  function decode(data) {
    if (Uint8Array.fromBase64) return Uint8Array.fromBase64(data).buffer;
    const raw=atob(data);
    const bytes=new Uint8Array(raw.length);
    for (let i=0; i<raw.length; i++) bytes[i]=raw.charCodeAt(i);
    return bytes.buffer;
  }

  async function unpack(key,data) {
    if (key==='overview' || data.length<1024*1024 || !window.Worker) return decode(data);
    let url, worker;
    try {
      const source=decode.toString()+
        ' self.onmessage=e=>{const buffer=decode(e.data);self.postMessage(buffer,[buffer]);};';
      url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
      worker=new Worker(url);
      return await new Promise((resolve,reject)=>{
        worker.onmessage=e=>resolve(e.data);
        worker.onerror=e=>{ e.preventDefault(); reject(e); };
        worker.postMessage(data);
      });
    } catch {
      // Some local-file policies disallow workers. Keep the offline path usable.
      return decode(data);
    } finally {
      worker?.terminate();
      if (url) URL.revokeObjectURL(url);
    }
  }

  async function receive(key, data) {
    const entry = pending.get(key);
    if (!entry || entry.received) return;
    entry.received = true;
    try {
      const buffer=await unpack(key,data);
      loader.parse(buffer, '', gltf => {
        const parts = {};
        gltf.scene.traverse(obj => { if (obj.isMesh) parts[obj.name] = obj; });
        if (!parts[key === 'overview' ? 'sun_low' : key]) {
          discard(parts);
          entry.reject(new Error('缺少主网格 ' + key));
          return;
        }
        entry.resolve(parts);
      }, entry.reject);
    } catch (err) {
      entry.reject(err);
    }
  }

  // Cancelled GLTF loads may already own decoded ImageBitmaps, before the
  // renderer has wrapped any of their maps in shader uniforms.
  function discard(parts) {
    const resources=new Set();
    for (const {geometry,material} of Object.values(parts)) {
      resources.add(geometry);
      resources.add(material);
      for (const item of Object.values(material)) if (item?.isTexture) resources.add(item);
    }
    dispose(resources);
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
    dispose(resources);
  }

  function dispose(resources) {
    resources.forEach(item => {
      item.dispose();
      if (item.isTexture && item.image && item.image.close) item.image.close();
    });
  }

  return { load, receive, release, discard };
})();
