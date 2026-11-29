import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateRoom} from '../web/room-model.mjs';

const room = {length:4,width:3,height:2.8,cadr:220,unit:'metric'};

test('room volume and equivalent air changes follow the entered dimensions',() => {
  const value = calculateRoom(room);
  assert.ok(Math.abs(value.volume-33.6) < 1e-10);
  assert.equal(value.delivery,220);
  assert.ok(Math.abs(value.equivalent-220/33.6) < 1e-10);
  assert.equal(calculateRoom({...room,length:8}).equivalent,value.equivalent/2);
});

test('cubic feet per minute is converted before dividing by room volume',() => {
  const result = calculateRoom({...room,cadr:100,unit:'cfm'});
  assert.ok(Math.abs(result.delivery-169.901079552) < 1e-9);
  assert.ok(Math.abs(result.equivalent-169.901079552/33.6) < 1e-9);
});

test('invalid dimensions or unknown CADR do not return a guessed rate',() => {
  assert.equal(calculateRoom({...room,length:0}),null);
  assert.equal(calculateRoom({...room,height:Infinity}),null);
  assert.equal(calculateRoom({...room,cadr:NaN}).equivalent,null);
  assert.equal(calculateRoom({...room,unit:'unknown'}).delivery,null);
});
