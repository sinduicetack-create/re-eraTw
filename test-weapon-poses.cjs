/* Run the game's update and runner on a stationary target and record atlas blits. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const blits = [];
const ui = { dataset: {}, style: {}, addEventListener() {} };
const canvas = {
  ...ui, width: 480, height: 270,
  getBoundingClientRect() { return this; },
  getContext() { return { drawImage(...args) { blits.push(args); } }; },
};
const sandbox = vm.createContext({
  assert, blits, console, performance,
  document: { querySelector: () => canvas, getElementById: () => ({ ...ui }) },
  window: ui, Image: class {}, ResizeObserver: class { observe() {} },
  requestAnimationFrame() {},
});
for (const file of ["assets/poses.js","game.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname,"dist",file),"utf8"),sandbox);
}
vm.runInContext(`{
  const releases = [];
  const fire = strike;
  strike = (weapon, angle) => { releases.push(weapon.id); fire(weapon,angle); };
  for (const [name, clips] of Object.entries(spritePoses.characters)) {
    for (const [id, clip] of Object.entries(clips)) {
      reset(name);
      const atlas = fighters[name].atlas;
      Object.assign(atlas, { complete:true, naturalWidth:(1+Math.max(...Object.values(clips).flat()))*96, naturalHeight:864 });
      hero.weapons = [{ id, level:1, timer:0 }];
      enemies.push({ x:0, y:160, hp:1000, speed:0, snap:0, cooldown:10 });
      spawnIn=100;
      releases.length=0;
      const seen = new Set();
      for (let tick=0;tick<(id==="fan"?73:37);tick++) {
        update(1/120);
        runner(0,126);
        assert.equal(blits.at(-1)[2], 192);
        if (hero.attack>0) seen.add(blits.at(-1)[1]/96);
      }
      assert.deepEqual([...seen],clip,id);
      assert.deepEqual(releases,[id]);
    }
    reset(name);
    hero.weapons = Object.keys(clips).filter(id=>id!=="sword" || !clips.longSword)
      .map(id=>({ id, level:1, timer:0 }));
    enemies.push({ x:0, y:160, hp:10000, speed:0, snap:0, cooldown:10 });
    spawnIn=100;
    releases.length=0;
    for (let tick=0;tick<600;tick++) update(1/120);
    for (const {id} of hero.weapons) assert(releases.includes(id),id);
  }
}`,sandbox);
console.log("Seven weapon clips reached all six poses and fired once; overlapping cooldowns serviced.");
vm.runInContext(`{
  for (const name of ["sakuya", "tenshi"]) {
    reset(name);
    const fighter = fighters[name];
    Object.assign(fighter.movement, {naturalWidth: name === "tenshi" ? 2304 : 1536});
    Object.assign(fighter.upper, {naturalWidth: 2592});
    const speeds = {};
    const frames = new Set();
    for (let tick = 0; tick < 178; tick++) {
      const old = hero.x;
      updateLocomotion(1,0,1,1/60);
      speeds[hero.gait] = (hero.x-old)*60;
      runner(0,126);
      frames.add(blits.at(-1)[1]);
    }
    assert(speeds.walk < speeds.run);
    assert.equal(frames.size,name === "tenshi" ? 24 : 16);
    if (name === "tenshi") assert(speeds.run < speeds.ride);
    hero.attack = hero.attackDuration * 0.5;
    hero.activeWeapon = hero.weapons[0];
    hero.attackAngle = Math.PI;
    const count = blits.length;
    runner(0,126);
    assert.equal(blits.length,count+2);
    assert.equal(blits.at(-2)[0],fighter.movement);
    assert.equal(blits.at(-1)[0],fighter.upper);
    assert.equal(blits.at(-1)[2],4*96); // west-facing attack with eastward footwork
    updateLocomotion(0,0,0,1/60);
    assert(!hero.walking && !hero.stridePhase && !hero.moveHold);
    for (let tick=0;tick<240;tick++) updateLocomotion(0,.5,.5,1/60);
    assert.equal(hero.gait,"walk");
    hero.x=arena.right-8;
    updateLocomotion(1,0,1,1/60);
    assert(!hero.walking);
  }
}`,sandbox);
console.log("Walk, run, mounted travel, independent aim, analogue walking and blocked movement passed.");
vm.runInContext(`{
  for (const name of ["sakuya","tenshi"]) {
    reset(name);
    fighters[name].blink.naturalWidth = 288;
    const columns = [];
    const emitted = new Set();
    for (let tick=0;tick<390;tick++) {
      updateBlink(1/120);
      runner(0,126);
      const [source,sx] = blits.at(-1);
      if (source === fighters[name].blink && sx !== columns.at(-1)) columns.push(sx);
      if (hero.eyeDrop) emitted.add(hero.eyeDrop);
    }
    assert.deepEqual(columns,[0,96,192,96,0]);
    assert.equal(emitted.size,1);
    assert.equal(hero.eyeDrop,null);
    hero.blinkTime=.095;
    updateBlink(.01);
    const released=hero.eyeDrop;
    assert(released);
    hero.walking=true;
    hero.x+=15;
    updateBlink(.02);
    assert.equal(hero.eyeDrop,released);
    assert(released.age>0 && released.x<hero.x);
  }
}`,sandbox);
console.log("Both blink cycles closed and reopened in order, emitted once, and detached on movement.");
vm.runInContext(`{
  for (let level = 1; level <= 10; level++) {
    for (const id of ["sword", "longSword", "fan"]) {
      reset(id === "fan" ? "sakuya" : "tenshi");
      const range = weaponStats(id, level).range;
      const stages = id === "fan" ? [0, 1, 2] : [0];
      for (const stage of stages) {
        const reach = stage === 2 ? thrustRange(range) : range;
        const damage = weaponStats(id, level).damage;
        enemies = [[reach,0], [reach+1,0], [-10,0], [20,20]].map(([x,y]) =>
          ({x:hero.x+x, y:hero.y+y, hp:100}));
        if (id === "fan") comboHit({id,level},0,stage);
        else strike({id,level},0);
        const area = sweeps.at(-1);
        assert.equal(area.range, reach);
        assert.deepEqual(enemies.map(e=>100-e.hp),
          [damage,0,id==="longSword"?damage:0,stage===2?0:damage]);
        let boundary;
        Object.assign(ctx, { save(){}, restore(){}, translate(){}, rotate(){}, beginPath(){},
          moveTo(){}, lineTo(){}, closePath(){}, arc(...args){boundary=args;}, clip(){}, fill(){} });
        drawSweep(area,0,0);
        assert.deepEqual(boundary,[0,0,reach,-area.halfArc,area.halfArc]);
      }
    }
  }
  reset("sakuya");
  const weapon = {id:"fan",level:1,timer:0};
  hero.weapons=[weapon]; hero.facing=0; spawnIn=100;
  const target = {x:hero.x+40,y:hero.y,hp:100,speed:0,snap:0,cooldown:10};
  enemies=[target];
  const cuts=[];
  const record = comboHit;
  comboHit = (...args) => { cuts.push(args[2]); record(...args); };
  for (let tick=0;tick<75;tick++) update(1/120);
  assert.deepEqual(cuts,[0,1,2]);
  assert.equal(target.hp,94);
  assert.equal(knives.length,0);
}`,sandbox);
console.log("All ten levels matched rendered and damaging sectors. The combo landed three timed hits.");
vm.runInContext(`{
  reset("sakuya"); seed = 12345; spawnIn = 100;
  const plants = [...nearbyPlants(0, 240, 220)];
  const grass = plants.find(p => p.kind === 1);
  const tree = plants.find(p => p.kind === 0);
  assert(grass && tree);
  hero.x = grass.x - 16; hero.y = grass.y;
  for (let tick=0; tick<52; tick++) update(1/120);
  assert.equal(plantHealth.get(grass.id), 0, "automatic knife cuts grass");
  hero.x = tree.x - 16; hero.y = tree.y;
  const before = plantHealth.get(tree.id) ?? tree.maxHp;
  bladeHit(Math.PI,30,0.5,1,"cut",0.15);
  assert.equal(plantHealth.get(tree.id) ?? tree.maxHp,before);
  bladeHit(0,30,0.5,1,"cut",0.15);
  assert.equal(plantHealth.get(tree.id),before-1);
  fallingStones.push({x:tree.x,y:tree.y,age:0,fallTime:.3,range:12,damage:4});
  hero.x+=150;
  updateKeystones(.31);
  assert.equal(plantHealth.get(tree.id),0);
  chunks.clear();
  assert(![...nearbyPlants(tree.x,tree.y,16)].some(p=>p.id===tree.id));
  assert.equal(drops.length,0);
  assert.equal(defeats,0);
  reset(); seed=12345;
  assert([...nearbyPlants(tree.x,tree.y,16)].some(p=>p.id===tree.id));
}`,sandbox);
console.log("Seeded vegetation passed knife, directional blade, impact, revisit and new-run checks.");
