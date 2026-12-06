import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { calculateMileage } from '../novi-v2/novie-v2/mileage.mjs';

test('mileage measures an odometer trip and estimates a planned trip', () => {
  assert.deepEqual(calculateMileage({start:0,end:200,fuel:10,price:100,trip:350}), {
    mileage:20, perHundred:5, fuelCost:1000, costPerKm:5, tripFuel:17.5, tripCost:1750
  });
  assert.deepEqual(calculateMileage({trip:500,expected:25}), { tripFuel:20 });
});

test('mileage rejects missing, zero, negative and reversed readings', () => {
  for (const input of [{},{distance:120},{distance:120,fuel:0},{trip:-8},{trip:1},{start:40,end:30,fuel:5},{distance:'NaN',fuel:2}]) {
    assert.throws(() => calculateMileage(input));
  }
});

test('one character GLB contains the calendar outfits, anger and all eight actions', () => {
  const raw = fs.readFileSync(new URL('../novi-v2/novie-v2/assets/models/Novi_Walk_Run.glb',import.meta.url));
  const model = JSON.parse(raw.toString('utf8',20,20+raw.readUInt32LE(12)));
  const extension = 'KHR_materials_variants';
  const names = model.extensions[extension].variants.map(x=>x.name);
  for (const name of ['Original','Summer','Monsoon','Autumn','Winter','Angry']) assert.ok(names.includes(name));
  const mappings = model.meshes[0].primitives[0].extensions[extension].mappings;
  names.forEach((_,index) => assert.ok(mappings.some(mapping => mapping.variants.includes(index))));
  const clips = model.animations.map(clip=>clip.name);
  for (const name of ['idle','wave','walk','run','work','relax','sleep','dance']) assert.ok(clips.includes(name));
});
