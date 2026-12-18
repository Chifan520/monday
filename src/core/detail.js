const detailModels = new Map();
const modelRequests = new Map();

async function prepareMaps(model, owner) {
  const maps=new Set();
  model.traverse(({material})=>{
    for (const u of Object.values(material?.uniforms || {})) {
      if (!u.shared && u.value?.isTexture) maps.add(u.value);
    }
  });
  for (const map of maps) {
    // Spread the uploads and mip generation over successive animation frames.
    if (owner!==zoomedPlanet) break;
    await new Promise(requestAnimationFrame);
    if (owner!==zoomedPlanet) break;
    renderer.initTexture(map);
  }
}

function loadDetail(key) {
  if (detailModels.has(key)) {
    const model = detailModels.get(key);
    detailModels.delete(key);
    detailModels.set(key, model);
    return Promise.resolve(model);
  }
  if (modelRequests.has(key)) return modelRequests.get(key);
  // Coalesce back-to-back selections before reading the file. Decode, build
  // shader materials, upload each map and bind the mesh on separate frames.
  const task = (async()=>{
    const owner=targetByKey.get(key);
    await new Promise(requestAnimationFrame);
    if (owner!==zoomedPlanet) return null;
    const parts=await SolarAssets.load(key);
    await new Promise(requestAnimationFrame);
    if (owner!==zoomedPlanet) {
      SolarAssets.discard(parts);
      return null;
    }
    const model=owner.anchor ? SmallWorlds.model(owner,parts[key]) : SolarMaterials.model(key,parts,owner.low);
    try {
      await prepareMaps(model,owner);
      if (owner===zoomedPlanet) await new Promise(requestAnimationFrame);
    } catch (error) {
      SolarAssets.release(model);
      throw error;
    }
    if (owner!==zoomedPlanet) {
      SolarAssets.release(model);
      return null;
    }
    detailModels.set(key,model);
    // Keep at most three close-ups. Never evict the active model.
    while (detailModels.size > 3) {
      const oldest = [...detailModels.keys()].find(k => k !== key &&
        (!zoomedPlanet || k !== planetKey(zoomedPlanet)) &&
        (!departing || k !== planetKey(departing)));
      SolarAssets.release(detailModels.get(oldest));
      detailModels.delete(oldest);
    }
    return model;
  })().finally(() => modelRequests.delete(key));
  modelRequests.set(key, task);
  return task;
}
