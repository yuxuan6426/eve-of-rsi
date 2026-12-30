(async function () {
  'use strict';
  const T = ViewerLib,
    $ = (id) => document.getElementById(id),
    stage = $('stage');
  const unpack = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const cfg = JSON.parse(new TextDecoder().decode(unpack($('data').dataset.options)));
  const source = unpack($('data').textContent);
  $('data').remove();
  document.title = cfg.title + ' · Sculta';
  $('title').textContent = cfg.title;
  $('title').title = cfg.title;
  $('note').hidden = !cfg.note;
  $('note').textContent = cfg.note;

  const paths = {
    full: 'M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6',
    download: 'M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5',
    reset: 'M3 5v5h5M3.6 10a8.6 8.6 0 1 1 .7 6',
    plus: 'M4 12h16M12 4v16',
    minus: 'M4 12h16',
    eye: 'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    closed: 'M2 3l20 18M4 8l-2 4q5 7 12 7m-4-14Q17 4 22 12l-3 4M9 10q-1 4 4 5',
    close: 'M5 5l14 14M19 5 5 19',
    play: 'M7 4l12 8-12 8z',
    pause: 'M6 5h4v14H6zM14 5h4v14h-4z',
    back: 'M4 12h16M10 6l-6 6 6 6',
  };
  const icon = (n) =>
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path ' +
    (['play', 'pause'].includes(n) ? 'fill="currentColor" ' : '') +
    'd="' +
    paths[n] +
    '"/></svg>';
  for (const n of ['full', 'close', 'download', 'reset', 'plus', 'minus'])
    $(n).insertAdjacentHTML('afterbegin', icon(n));

  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  stage.prepend(renderer.domElement);
  const canvas = renderer.domElement;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-100, 100, 100, -100, 1, 2000);
  const orbit = new T.OrbitControls(camera, canvas);
  orbit.minZoom = 0.35;
  orbit.maxZoom = 7;
  orbit.zoomSpeed = 1.15;
  const envScene = new T.Scene();
  envScene.background = new T.Color(0.095, 0.108, 0.135);
  const addPanel = (x, y, z, w, h, v) => {
    const plane = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ color: new T.Color(v, v * 0.998, v * 0.99), side: T.DoubleSide }),
    );
    plane.position.set(x, y, z);
    plane.lookAt(0, 0, 0);
    envScene.add(plane);
  };
  addPanel(-4, 4, 1.2, 5, 9, 3.3);
  addPanel(4, 3, -2, 4, 7, 4);
  addPanel(1, -5, 2, 6, 1.5, 1.7);
  addPanel(1, 1, 5, 1.15, 7, 3);
  addPanel(5, -1, 0, 1.2, 9, 1.2);
  addPanel(-4, -2, -4, 2.4, 9, 2.5);
  addPanel(4, 0, 3, 1.8, 6, 2.45);
  const gen = new T.PMREMGenerator(renderer);
  scene.environment = gen.fromScene(envScene, 0.025, 0.1, 30).texture;
  scene.environmentIntensity = 0.86;
  gen.dispose();
  const light = new T.DirectionalLight(0xfff8eb, 1.63);
  light.position.set(-100, 165, 225);
  light.castShadow = true;
  Object.assign(light.shadow.camera, {
    left: -116,
    right: 116,
    bottom: -116,
    top: 116,
    near: 1,
    far: 590,
  });
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.normalBias = 0.093;
  light.shadow.bias = -0.000062;
  const fill = new T.DirectionalLight(0xdeedff, 0.47);
  fill.position.set(80, -110, 60);
  scene.add(light, fill, new T.HemisphereLight(0xeaf2ff, 0xc9d0dd, 0.42));

  const manager = new T.LoadingManager();
  manager.setURLModifier((url) => {
    if (!/^(data:|blob:)/i.test(url)) throw Error('External file');
    return url;
  });
  const gltf = await new T.GLTFLoader(manager).parseAsync(source.buffer, '');
  const model = gltf.scene,
    root = new T.Group();
  model.updateMatrixWorld(true);
  const items = [],
    bounds = new T.Box3();
  function fmt(n) {
    return Number(n.toPrecision(5)).toLocaleString('zh-CN', { maximumSignificantDigits: 6 });
  }
  function mm(v) {
    return cfg.sculta ? [v.x, v.z, v.y].map((n) => n * 1000) : [v.x, v.y, v.z].map((n) => n * 1000);
  }
  function dims(box) {
    return mm(box.getSize(new T.Vector3())).map(fmt);
  }
  function eachMaterial(o, fn) {
    (Array.isArray(o.material) ? o.material : [o.material]).forEach(fn);
  }
  function instanceBox(o) {
    const box = new T.Box3();
    if (o.isInstancedMesh) {
      o.computeBoundingBox();
      return box.copy(o.boundingBox).applyMatrix4(o.matrixWorld);
    }
    const p = new T.Vector3();
    for (let i = 0; i < o.geometry.attributes.position.count; i++)
      box.expandByPoint(o.getVertexPosition(i, p).applyMatrix4(o.matrixWorld));
    return box;
  }
  model.traverse((o) => {
    if (!o.isMesh) return;
    const i = items.length,
      box = instanceBox(o);
    if (box.isEmpty()) return;
    if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
    function prepare(m) {
      const a = m.clone();
      if (!a.map && a.color.getHex() === 0xffffff && !a.name && !a.vertexColors) {
        a.color.set([0x6687ac, 0xd6a264, 0x588c8a, 0x909bad, 0xbe775e][i % 5]);
        a.metalness = 0.43;
        a.roughness = 0.38;
      }
      return a;
    }
    o.material = Array.isArray(o.material) ? o.material.map(prepare) : prepare(o.material);
    o.castShadow = true;
    o.receiveShadow = true;
    const material = Array.isArray(o.material) ? o.material[0] : o.material;
    const rawName = String(o.userData.name || o.name || o.parent?.name || '零件 ' + (i + 1));
    const name = Object.hasOwn(cfg.labels, rawName) ? cfg.labels[rawName] : rawName;
    const triangles =
      Math.floor((o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3) *
      (o.isInstancedMesh ? o.count : 1);
    items.push({
      o,
      name,
      triangles,
      box,
      color: '#' + material.color.getHexString(),
      base: o.position.clone(),
      matrix: o.matrixWorld.clone(),
      center: box.getCenter(new T.Vector3()),
      offset: new T.Vector3(),
      emissive: material.emissive?.clone(),
    });
    bounds.union(box);
  });
  if (!items.length) throw Error('No mesh nodes');
  const center = bounds.getCenter(new T.Vector3()),
    extent = bounds.getSize(new T.Vector3());
  const scale = 128 / Math.max(extent.x, extent.y, extent.z, 1e-10);
  root.add(model);
  root.position.copy(center).multiplyScalar(-scale);
  root.scale.setScalar(scale);
  scene.add(root);
  root.updateMatrixWorld(true);
  const mixer = new T.AnimationMixer(model);
  const clips = gltf.animations.filter((c) => c.duration > 0);
  let active,
    playing = false,
    exploding = false,
    wire = false,
    selected = -1,
    solo = -1,
    dirty = true;
  let amount = 0.85,
    spin = 24,
    frame = 0,
    last = 0;
  const hasMany = items.length > 1;
  $('assembled').textContent = hasMany ? '总装' : '模型';
  $('explode').hidden = !hasMany;
  $('count').textContent = '零件列表 · ' + items.length;
  dims(bounds).forEach((s, i) => ($('d' + 'xyz'[i]).textContent = s + ' mm'));
  $('tris').textContent = items.reduce((n, e) => n + e.triangles, 0).toLocaleString('zh-CN');
  const down = $('download'),
    menu = $('menu'),
    slider = $('slider'),
    toggle = $('toggle');
  $('close').innerHTML = icon('close');
  function fit(reset = true) {
    const box = new T.Box3();
    items.forEach((e) => {
      if (e.o.visible)
        box.union(e.box.clone().translate(e.offset.clone().multiplyScalar(exploding ? amount : 0)));
    });
    if (box.isEmpty()) box.copy(bounds);
    const target = box.getCenter(new T.Vector3()).sub(center).multiplyScalar(scale);
    const camdir = reset
      ? new T.Vector3(0.88, 0.73, 1.28).normalize()
      : camera.position.clone().sub(orbit.target).normalize();
    camera.position.copy(target).addScaledVector(camdir, 650);
    orbit.target.copy(target);
    camera.lookAt(target);
    const w = stage.clientWidth,
      h = stage.clientHeight,
      aspect = w / h;
    const v = box.getSize(new T.Vector3()).multiplyScalar(scale);
    const up = new T.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    const right = new T.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const span = (d) => Math.abs(d.x) * v.x + Math.abs(d.y) * v.y + Math.abs(d.z) * v.z;
    // Keep the far plane behind very long, exploded stacks.
    const distance = Math.max(650, v.length() * 1.6);
    camera.position.copy(target).addScaledVector(camdir, distance);
    camera.far = Math.max(2000, distance * 2.5);
    const range = Math.max(0.001, span(right) / (0.88 * aspect), span(up) / 0.76, v.length() * 0.84);
    Object.assign(camera, {
      left: (-range * aspect) / 2,
      right: (range * aspect) / 2,
      top: range / 2,
      bottom: -range / 2,
      zoom: 1,
    });
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    orbit.update();
    dirty = true;
    schedule();
  }
  // Separation is computed in world coordinates, then transformed into each parent's local frame.
  function planOffsets() {
    const axis = $('spreadSelect').value;
    const dims = extent.toArray();
    const variance = [0, 1, 2].map((k) =>
      items.reduce((v, e) => v + (e.center.getComponent(k) - center.getComponent(k)) ** 2, 0),
    );
    const longest = variance.indexOf(Math.max(...variance));
    const axial = axis !== 'auto' || variance[longest] > 0.79 * variance.reduce((a, b) => a + b, 0);
    const index = axis === 'auto' ? longest : 'xyz'.indexOf(axis);
    const dir = cfg.sculta && axis !== 'auto' ? [0, 2, 1][index] : index;
    const sign = cfg.sculta && axis === 'y' ? -1 : 1;
    const unit = new T.Vector3().setComponent(dir, sign);
    const order = [...items].sort((a, b) => a.center.dot(unit) - b.center.dot(unit));
    const length = Math.max(...dims);
    const gap = length * Math.max(0.035, 0.4 / order.length);
    let cursor = 0;
    for (const e of order) {
      const thickness = e.box.getSize(new T.Vector3()).getComponent(dir);
      e.slot = cursor + thickness / 2;
      cursor += thickness + gap;
    }
    const central = order.filter((m) => m.center.distanceTo(center) < 0.015 * length).length;
    for (const [i, e] of order.entries()) {
      if (axial) {
        e.offset
          .copy(unit)
          .multiplyScalar(e.slot - (cursor - gap) / 2 - e.center.clone().sub(center).dot(unit));
      } else {
        const delta = e.center.clone().sub(center),
          unitRadius = delta.length() / length;
        if (unitRadius > 0.015) e.offset.copy(delta).setLength(length * (0.25 + unitRadius * 0.8));
        else if (central > 1) {
          const phi = i * 2.3999632;
          e.offset
            .set(Math.cos(phi), 0.65 * Math.sin(phi * 2), Math.sin(phi))
            .multiplyScalar(length * 0.52);
        } else e.offset.set(0, 0, 0);
      }
    }
  }

  function axes() {
    const q = camera.quaternion.clone().invert();
    $('xyz').innerHTML = [
      ['X', '#dd4340', 1, 0, 0],
      ['Y', '#15885b', 0, 1, 0],
      ['Z', '#2a62c8', 0, 0, 1],
    ]
      .map(([l, c, x, y, z]) => {
        const d = new T.Vector3(x, y, z)
          .applyAxisAngle(new T.Vector3(1, 0, 0), cfg.sculta ? -Math.PI / 2 : 0)
          .applyQuaternion(q);
        return (
          '<g stroke="' +
          c +
          '" stroke-width="2.8"><path d="M48 52l' +
          d.x * 33 +
          ' ' +
          -d.y * 33 +
          '"/><circle cx="' +
          (48 + d.x * 33) +
          '" cy="' +
          (52 - d.y * 33) +
          '" r="2" fill="' +
          c +
          '"/><text x="' +
          (48 + d.x * 45) +
          '" y="' +
          (56 - d.y * 45) +
          '" text-anchor="middle" stroke="none" font-size="15" font-weight="bold" fill="' +
          c +
          '">' +
          l +
          '</text></g>'
        );
      })
      .join('');
  }

  const target = new T.WebGLRenderTarget(1, 1, {
    samples: 4,
    depthTexture: new T.DepthTexture(1, 1),
    type: T.UnsignedByteType,
  });
  const post = new T.Scene(),
    ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const fx = new T.ShaderMaterial({
    uniforms: {
      pic: { value: target.texture },
      depth: { value: target.depthTexture },
      px: { value: new T.Vector2() },
      mm: { value: 0.15 },
      zrange: { value: 1999 },
    },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 v;uniform sampler2D pic,depth;uniform vec2 px;uniform float mm;uniform float zrange;
 float z(vec2 uv){return texture2D(depth,uv).r*zrange;}
 void main(){
 vec4 c=texture2D(pic,v); if(c.a<.002){gl_FragColor=vec4(0.);return;}
 float d=z(v);float ao=0.;float edge=0.;
 float bias=fract(dot(v/px,vec2(.25,.5)))*3.14159;
 for(int i=0;i<14;i++){
  float u=(float(i)+.5)/14.;float a=2.39996*float(i)+bias;
  float r=1.+u*u*min(58.,6./mm);
  vec2 offset=vec2(cos(a),sin(a))*r*px;
  float gap=d-z(v+offset);
  float s=max(.14,r*mm);
  ao+=smoothstep(.2,1.7,gap/s)*(1.-smoothstep(10.,38.,gap));
 }
 for(int i=0;i<4;i++){
  float t=1.570796*float(i);float diff=z(v+px*vec2(cos(t),sin(t))*1.18)-d;
  edge+=smoothstep(1.,6.,abs(diff)/mm)*sign(diff);
 }
 vec3 col=c.rgb/max(.01,c.a);
 col=max(vec3(0.),(col-.17)*1.14+.159);
 col*=exp(-ao*.127);
 col+=max(0.,edge)*.058;
 col*=1.+min(0.,edge)*.115;
 gl_FragColor=vec4(col,c.a);
 #include <colorspace_fragment>
 gl_FragColor.rgb*=c.a;
 }`,
  });
  post.add(new T.Mesh(new T.PlaneGeometry(2, 2), fx));
  function draw() {
    const w = canvas.width,
      h = canvas.height;
    target.setSize(w, h);
    fx.uniforms.px.value.set(1 / w, 1 / h);
    fx.uniforms.zrange.value = camera.far - camera.near;
    fx.uniforms.mm.value = (2 * camera.top) / h / camera.zoom;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(post, ortho);
    axes();
    dirty = false;
  }

  function spread() {
    root.updateMatrixWorld(true);
    for (const e of items) {
      const p = e.o.parent.matrixWorld.clone().invert();
      const delta = e.offset
        .clone()
        .multiplyScalar(amount * scale)
        .applyMatrix4(p)
        .sub(new T.Vector3().applyMatrix4(p));
      e.o.position.copy(e.base).add(delta);
    }
    root.updateMatrixWorld(true);
    fit(false);
  }
  function refresh() {
    for (const [i, e] of items.entries()) {
      const picked = selected === i;
      e.row.classList.toggle('focus', picked);
      e.row.classList.toggle('off', !e.o.visible);
      e.eye.innerHTML = icon(e.o.visible ? 'eye' : 'closed');
      e.eye.title = (e.o.visible ? '隐藏 ' : '显示 ') + e.name;
      e.eye.setAttribute('aria-label', e.eye.title);
      eachMaterial(e.o, (m) => {
        if (m.emissive) {
          m.emissive.copy(e.emissive);
          if (picked) m.emissive.add(new T.Color(0x9b580d));
        }
        m.wireframe = wire;
      });
    }
    $('wire').classList.toggle('on', wire);
    $('details').hidden = selected < 0;
    dirty = true;
    schedule();
    if (selected < 0) return;
    const e = items[selected];
    $('choice').textContent = e.name;
    $('choice').title = e.name;
    $('dimensions').textContent = dims(e.box).join(' × ') + ' mm';
    $('triangles').textContent = e.triangles.toLocaleString('zh-CN') + ' 个三角面';
    $('isolate').hidden = !hasMany;
    $('isolate').textContent = solo === selected ? '全部显示' : '单独查看';
    $('stl').hidden = !!(e.o.isSkinnedMesh || e.o.isInstancedMesh || e.o.morphTargetInfluences);
  }
  function showAll() {
    for (const e of items) e.o.visible = true;
    solo = -1;
    selected = -1;
    refresh();
    fit(false);
  }
  function pick(i) {
    if (i === selected) i = -1;
    if (solo !== -1 && solo !== i) showAll();
    selected = i;
    if (i !== -1) items[i].o.visible = true;
    refresh();
  }
  items.forEach((e, i) => {
    const el = document.createElement('div');
    el.className = 'part';
    el.innerHTML =
      '<button class="name"><span class="dot"></span><span></span></button><button class="eye"></button>';
    const name = el.firstElementChild;
    name.lastElementChild.textContent = e.name;
    name.title = e.name;
    name.style.setProperty('--color', e.color);
    name.onclick = () => pick(i);
    e.row = el;
    e.eye = el.lastElementChild;
    e.eye.onclick = () => {
      if (solo !== -1) showAll();
      e.o.visible = !e.o.visible;
      if (!e.o.visible && selected === i) selected = -1;
      refresh();
    };
    $('list').append(el);
  });
  $('isolate').onclick = () => {
    if (solo === selected) return showAll();
    solo = selected;
    items.forEach((e, i) => (e.o.visible = i === selected));
    refresh();
    fit(false);
  };
  $('all').onclick = showAll;
  $('close').onclick = () => pick(-1);
  function save(blob, name) {
    const href = URL.createObjectURL(blob),
      a = document.createElement('a');
    a.href = href;
    a.download = name.replace(/[\/:*?"<>|]/g, '_');
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 30000);
    menu.hidden = true;
  }
  $('stl').onclick = () => {
    const e = items[selected],
      g = e.o.geometry
        .clone()
        .applyMatrix4(e.matrix)
        .rotateX(Math.PI / 2)
        .scale(1000, 1000, 1000);
    g.computeBoundingBox();
    const c = g.boundingBox.getCenter(new T.Vector3());
    g.translate(-c.x, -c.y, -g.boundingBox.min.z);
    const mesh = new T.Mesh(g);
    mesh.updateMatrixWorld();
    const buf = new T.STLExporter().parse(mesh, { binary: true });
    save(new Blob([buf]), e.name + '.stl');
    g.dispose();
    mesh.material.dispose();
  };
  down.onclick = () => (menu.hidden = !menu.hidden);
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#menu,#download')) menu.hidden = true;
  });
  $('saveGLB').onclick = () => save(new Blob([source], { type: 'model/gltf-binary' }), cfg.file);
  $('saveImage').onclick = () => {
    draw();
    canvas.toBlob((blob) => save(blob, cfg.file.replace(/\.glb$/i, '') + '.png'));
  };
  $('full').onclick = () =>
    document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen();
  $('wire').onclick = () => {
    wire = !wire;
    refresh();
  };
  $('reset').onclick = () => fit();
  for (const [id, z] of [
    ['plus', 1.2],
    ['minus', 1 / 1.2],
  ])
    $(id).onclick = () => {
      camera.zoom = T.MathUtils.clamp(camera.zoom * z, orbit.minZoom, orbit.maxZoom);
      camera.updateProjectionMatrix();
      dirty = true;
      schedule();
    };
  function displayTime() {
    if (active && !exploding)
      slider.value = Math.round((active.time / active.getClip().duration) * 1000);
    slider.style.setProperty('--val', (slider.value / slider.max) * 100 + '%');
    $('readout').textContent = exploding
      ? Math.round(amount * 100) + '%'
      : active
        ? active.time.toFixed(1) + ' s'
        : spin + '°/s';
  }
  function play(value) {
    playing = value;
    toggle.innerHTML = icon(exploding ? 'back' : playing ? 'pause' : 'play');
    toggle.title = exploding ? '返回总装' : playing ? '暂停' : active ? '播放动画' : '自动旋转';
    toggle.setAttribute('aria-label', toggle.title);
    last = performance.now();
    schedule();
  }
  function mode(ex) {
    exploding = ex;
    stage.dataset.spread = String(ex);
    mixer.stopAllAction();
    active = null;
    for (const e of items) e.o.position.copy(e.base);
    if (ex) {
      planOffsets();
      spread();
    } else if (clips.length) {
      active = mixer.clipAction(clips[+$('clip').value]);
      active.reset().play();
      mixer.update(0);
    }
    $('assembled').classList.toggle('on', !ex);
    $('explode').classList.toggle('on', ex);
    $('spreadSelect').hidden = !ex;
    $('operation').hidden = ex;
    $('operation').textContent = active ? '进度' : '自转';
    $('clip').hidden = ex || clips.length < 2;
    $('rate').hidden = !active;
    slider.max = ex ? 100 : active ? 1000 : 90;
    slider.min = ex || active ? 0 : 1;
    slider.value = ex ? Math.round(amount * 100) : active ? 0 : spin;
    play(false);
    displayTime();
    showAll();
    fit();
  }
  clips.forEach((clip, i) => $('clip').add(new Option(clip.name || '动画 ' + (i + 1), String(i))));
  $('clip').onchange = () => mode(false);
  $('assembled').onclick = () => mode(false);
  $('explode').onclick = () => mode(true);
  $('spreadSelect').onchange = () => {
    planOffsets();
    spread();
  };
  slider.oninput = () => {
    if (exploding) {
      amount = +slider.value / 100;
      spread();
    } else if (active) {
      active.time = Math.min(0.999999, +slider.value / 1000) * active.getClip().duration;
      mixer.update(0);
      dirty = true;
      schedule();
    } else spin = +slider.value;
    displayTime();
    schedule();
  };
  toggle.onclick = () => (exploding ? mode(false) : play(!playing));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      pick(-1);
      menu.hidden = true;
    }
    if (e.code === 'Space' && e.target === document.body) {
      e.preventDefault();
      toggle.click();
    }
  });
  const ray = new T.Raycaster();
  let start;
  canvas.addEventListener('pointerdown', (e) => (start = [e.clientX, e.clientY]));
  canvas.addEventListener('pointerup', (e) => {
    if (!start || Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 4) return;
    const b = canvas.getBoundingClientRect();
    ray.setFromCamera(
      { x: (2 * (e.clientX - b.left)) / b.width - 1, y: 1 - (2 * (e.clientY - b.top)) / b.height },
      camera,
    );
    const hit = ray.intersectObjects(
      items.filter((m) => m.o.visible).map((m) => m.o),
      false,
    )[0];
    pick(hit ? items.findIndex((e) => e.o === hit.object) : -1);
  });

  function schedule() {
    if (!frame) frame = requestAnimationFrame(tick);
  }
  function tick(time) {
    frame = 0;
    const dt = Math.min(1, Math.max(0, (time - last) / 1000));
    last = time;
    if (playing) {
      if (active) {
        mixer.update(dt * Number($('rate').value));
        displayTime();
      } else {
        camera.position
          .sub(orbit.target)
          .applyAxisAngle(new T.Vector3(0, 1, 0), (dt * spin * Math.PI) / 180)
          .add(orbit.target);
        orbit.update();
      }
      dirty = true;
      schedule();
    }
    if (dirty) draw();
    if (playing) schedule();
  }
  orbit.addEventListener('change', () => {
    dirty = true;
    schedule();
  });
  new ResizeObserver(() => {
    fit(false);
    schedule();
  }).observe(stage);
  mode(false);
  draw();
  $('busy').hidden = true;
  stage.dataset.ready = 'true';
})().catch((e) => {
  console.error(e);
  document.getElementById('busy').textContent = '模型载入失败，请检查 WebGL 2 支持和 GLB 内容。';
});
