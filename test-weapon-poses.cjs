/* Run the game's update and runner on a stationary target and record atlas blits. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const blits = [];
const ui = { dataset: {}, style: {}, classList:{toggle(){}}, blur(){}, addEventListener() {} };
const canvas = {
  ...ui, width: 480, height: 270,
  getBoundingClientRect() { return this; },
  getContext() { return { setTransform(){}, drawImage(...args) { blits.push(args); } }; },
};
const sandbox = vm.createContext({
  assert, blits, console, performance,
  document: { querySelector: () => canvas, getElementById: () => ({
    ...ui, addEventListener(type, fn) { this["on"+type] = fn; }
  }) },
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
      const duration = weapons[id].motion ?? (id==="fan" ? 0.58 : 0.29);
      for (let tick=0;tick<Math.ceil(duration*120)+2;tick++) {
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
        const reach = stage === 2 ? finisherRange(range) : range;
        const damage = weaponStats(id, level).damage;
        const origin = id === "fan" ? gripOrigin("fan",stage,0) : hero;
        enemies = [[reach,0], [reach+1,0], [-10,0], [20,20]].map(([x,y]) =>
          ({x:origin.x+x, y:origin.y+y, hp:100}));
        if (id === "fan") comboHit({id,level},0,stage);
        else strike({id,level},0);
        const area = sweeps.at(-1);
        assert.equal(area.range, reach);
        assert.deepEqual(enemies.map(e=>100-e.hp),
          [damage,0,id==="longSword"?damage:0,damage]);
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
vm.runInContext(`{
  reset("sakuya");
  grantWeapon("fan"); hero.weapons[1].level=3; grantWeapon("mirror");
  assert.deepEqual(hero.weapons.map(w=>w.id),["knife","mirror"]);
  assert.equal(hero.weapons[1].level,3);
  for (let row=0; row<8; row++) {
    const angle=row*Math.PI/4;
    const hand=gripOrigin("knife",0,angle);
    strike({id:"knife",level:1},angle);
    assert.equal(knives.at(-1).x,hand.x);
    assert.equal(knives.at(-1).y,hand.y);
    for(let stage=0;stage<3;stage++) {
      comboHit(hero.weapons[1],angle,stage);
      const origin=gripOrigin("fan",stage,angle);
      assert.equal(sweeps.at(-1).x,origin.x);
      assert.equal(sweeps.at(-1).y,origin.y);
    }
    assert.equal(knives.at(-1).bounces,3);
  }
  width=160; height=110; hero.x=0; hero.y=100;
  for(let level=1;level<=10;level++) {
    comboHit({id:"mirror",level},0,2);
    const k=knives.at(-1), hp=1000;
    enemies=[24,46].map(x=>({x,y:k.y,hp}));
    advanceKnife(k,0.15);
    assert(enemies.every(e=>e.hp<hp));
    assert.equal(k.bounces,level-1);
    assert(k.dx<0 && k.x<79 && k.life>0);
    advanceKnife(k,10);
    assert.equal(k.bounces,0);
    assert.equal(k.life,0);
  }
  projectile(Math.PI/4,1200,weaponStats("mirror",1),null,{x:78,y:163},2);
  const corner=knives.at(-1);
  advanceKnife(corner,0.02);
  assert.equal(corner.bounces,1);
  assert(corner.dx<0 && corner.dy<0);
}`,sandbox);
console.log("All eight hand origins, evolution, penetration, ten bounce budgets and corner reflection passed.");
vm.runInContext(`{
  for (const [id, stage] of [["sword",0],["longSword",0],["fan",0],["fan",1],["fan",2],["mirror",2]]) {
    const combo = weapons[id].kind === "combo";
    reset(combo ? "sakuya" : "tenshi");
    hero.level=10; hero.moveHold=3; hero.weapons=[]; spawnIn=100;
    const origin=combo ? gripOrigin("fan",stage,0) : hero;
    const stats=weaponStats(id,1), reach=stage===2 ? finisherRange(stats.range) : stats.range;
    const target = dx => ({x:origin.x+dx,y:origin.y,hp:90,speed:0,snap:0,cooldown:10});
    enemies=[target(reach-5),target(reach+8)];
    if (combo) comboHit({id,level:1},0,stage); else strike({id,level:1},0);
    const sweep=sweeps[0], ox=sweep.x-hero.x, oy=sweep.y-hero.y;
    // Isolate melee contacts from the additional piercing knife on the evolved finisher.
    knives=[];
    assert.deepEqual(enemies.map(e=>e.hp),[90-stats.damage,90]);
    keys.add("KeyD");
    for(let tick=0; tick<15; tick++) {
      update(1/120);
      assert.equal(hero.gait,combo?"run":"ride");
      assert(Math.abs(sweep.x-hero.x-ox)<1e-8 && Math.abs(sweep.y-hero.y-oy)<1e-8);
    }
    keys.clear();
    assert.deepEqual(enemies.map(e=>e.hp),[90-stats.damage,90-stats.damage]);
  }
  reset("sakuya");
  hero.weapons=[]; spawnIn=100;
  strike({id:"knife",level:1},0);
  comboHit({id:"mirror",level:1},0,2);
  const target={x:hero.x+100,y:hero.y,hp:60,speed:0,snap:0,cooldown:10};
  enemies=[target];
  strike({id:"bolt",level:1},0);
  const positions=knives.map(k=>[k.x,k.y]);
  hero.y+=12;
  update(1/120);
  knives.forEach((k,i)=>assert(Math.hypot(k.x-positions[i][0],k.y-positions[i][1])<=k.speed/120+1e-6));
}`,sandbox);
console.log("Running and riding melee followed each owner, hit new targets once, and left launched projectiles independent.");
vm.runInContext(`{
  function startBattle() {
    reset("tenshi"); setMode("intro");
    assert.equal(enemies.length,0);
    while (mode==="intro") ui.action.onclick();
    assert.equal(mode,"play");
    assert.equal(enemies.length,1);
    assert(enemies[0].boss && enemies[0].y > hero.y && enemies[0].y < hero.y + height/2);
    spawnIn=1000;
    hero.weapons[0].timer=100;
  }
  function mobs(n) {
    for (let i=0;i<n;i++) hitEnemy({x:hero.x+180,y:hero.y,hp:1},1);
  }
  function defeatMeiling() {
    hitEnemy(gateBoss,gateBoss.hp);
    update(1.16);
    assert.equal(gateBoss,null);
  }
  const step=()=>update(1/60);
  startBattle();
  hitEnemy(enemies[0],enemies[0].hp);
  assert.equal(smallDefeats,0);
  mobs(49);step();assert.equal(enemies.filter(e=>e.boss).length,0);
  mobs(1);step();assert.equal(enemies.filter(e=>e.boss).length,1);
  mobs(100);step();assert.equal(enemies.filter(e=>e.boss).length,3);
  // 第二階段：天子路線先打紅美鈴（03:00，北門），倒下 45 秒後咲夜登場，兩位都倒下才通關。
  const talk=()=>{ assert.equal(mode,"intro"); while (mode==="intro") ui.action.onclick(); assert.equal(mode,"play"); };
  elapsed=179.9;step();assert.equal(gateBoss,null);
  elapsed=180;step();assert(gateBoss && gateBoss.kit==="meiling");
  talk();
  step();assert.equal(enemies.filter(e=>e.gateBoss).length,1);
  defeatMeiling();assert.equal(mode,"play");
  assert(Math.abs(nextBossAt-elapsed-45)<1e-9);
  elapsed=nextBossAt-0.1;step();assert.equal(gateBoss,null);
  elapsed=nextBossAt;step();assert(gateBoss && gateBoss.kit==="sakuya");
  talk();
  defeatMeiling();assert.equal(mode,"victory");
  assert(!ui.backToSelect.hidden && !ui.action.hidden);
  const before=hero, weapon=hero.weapons[0], time=elapsed;
  ui.action.onclick();
  assert(endless && mode==="play" && hero===before && hero.weapons[0]===weapon && elapsed===time);
  mobs(99);step();assert.equal(gateBoss,null);
  mobs(1);step();assert(gateBoss && gateBoss.kit==="meiling");
  assert.equal(mode,"play");
  mobs(100);step();assert.equal(enemies.filter(e=>e.gateBoss).length,1);
  defeatMeiling();assert.equal(mode,"play");
  step();assert(gateBoss && gateBoss.kit==="sakuya");
  defeatMeiling();step();assert.equal(gateBoss,null);
  startBattle();assert(!endless && smallDefeats===0 && defeats===0);
  elapsed=180;step();talk();defeatMeiling();
  elapsed=nextBossAt;step();talk();defeatMeiling();
  ui.backToSelect.onclick();assert.equal(mode,"ready");
}`,sandbox);
console.log("Opening miniboss, 50-mob milestones, two-boss route with a 45 s gap, both clear choices and alternating endless rematches passed.");
